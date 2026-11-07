<script lang="ts">
  import { base } from "$app/paths";
  import SectionHeader from "$lib/components/SectionHeader.svelte";

  const siteUrl = "https://dansonkang.com";
  const title = "Four checks from Cloudflare's postmortem — a short note";
  const description =
    "What Cloudflare's GLM-5.3 incident report made me re-check in Lambda and TypeScript: timeouts, module-scope state, tests that read the body, and job states as a discriminated union.";
  const postmortem = "https://blog.cloudflare.com/kv-cache-exposure-remediation/";

  const stats = [
    { value: "1,048,576 / 681,280", label: "context window / memory pool, tokens" },
    { value: "155", label: "responses with other customers' data" },
    { value: "Aug 27 – Sep 9", label: "exposure window" },
  ];
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href="{siteUrl}/lambda-checklist" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:url" content="{siteUrl}/lambda-checklist" />
  <meta property="og:image" content="{siteUrl}/images/og.png" />
  <meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<div class="page">
  <article class="page-col">
    <header>
      <a class="backlink" href="{base}/">← danson kang</a>
      <h1>Four checks from Cloudflare's postmortem</h1>
      <p class="subtitle">
        A short note on what an AI-infra incident report sent me back to check
        in ordinary Lambda and TypeScript code.
      </p>
    </header>

    <div class="stats">
      {#each stats as s (s.label)}
        <div class="stat">
          <div class="stat-value">{s.value}</div>
          <div class="stat-label">{s.label}</div>
        </div>
      {/each}
    </div>

    <section>
      <SectionHeader text="The incident, briefly" level={2} />
      <div class="prose">
        <p>
          Cloudflare deployed GLM-5.3 on Workers AI with a context window of
          1,048,576 tokens. The memory pool behind it could hold 681,280. They
          knew about the mismatch before launch and expected the engine to
          return an error for anything it couldn't process.
        </p>
        <p>
          It didn't always. Between August 27 and September 9, 155 responses
          to prompts longer than 681,280 tokens contained fragments of other
          customers' requests. A security researcher reported it on September
          8. Those details come from Cloudflare's <a href={postmortem} rel="noopener">postmortem</a>.
        </p>
        <p>
          I don't work on AI infrastructure, but the causes weren't AI
          problems. Below are three of the causes, the Lambda or TypeScript check each one sent me to, and one more check from the same reading. The examples are generic.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="1. A limit set in one place, assumed elsewhere" level={2} />
      <div class="prose">
        <p>
          Cloudflare set the window in one layer and expected another layer to
          refuse anything over the real capacity. The Lambda version is the
          timeout. API Gateway stops waiting on an integration after 29
          seconds by default and returns a 504. If the function's own timeout
          is longer, the client sees an error while the function keeps
          running, possibly still writing.
        </p>
        <p>
          The 29 seconds is a default, not a hard ceiling. Since June 2024
          AWS lets you request a higher integration timeout for Regional and
          private REST APIs, through Service Quotas, and it can lower your
          account-level throttle quota. Edge-optimized APIs aren't covered by
          that announcement. So the number is a setting, and a test can state
          it in one place:
        </p>
      </div>
      <pre class="code">{`import { App } from "aws-cdk-lib";
import { Template } from "aws-cdk-lib/assertions";
import { ApiStack } from "../lib/api-stack";

const API_GATEWAY_TIMEOUT_SECONDS = 29;

test("Lambdas behind API Gateway time out first", () => {
  const template = Template.fromStack(new ApiStack(new App(), "Api"));

  const integrations = Object.values(
    template.findResources("AWS::ApiGateway::Method"),
  ).map((m) => JSON.stringify(m.Properties.Integration));

  const behindApi = Object.entries(
    template.findResources("AWS::Lambda::Function"),
  ).filter(([id]) => integrations.some((i) => i.includes('"' + id + '"')));

  expect(behindApi.length).toBeGreaterThan(0);

  const tooSlow = behindApi
    .filter(([, fn]) => (fn.Properties.Timeout ?? 3) >= API_GATEWAY_TIMEOUT_SECONDS)
    .map(([id]) => id);
  expect(tooSlow).toEqual([]);
});`}</pre>
      <div class="prose">
        <p>
          The <code>behindApi.length</code> assertion matters. If a refactor
          changes how the integration is wired, the loop would have nothing to
          check and the test would pass. The <code>?? 3</code> is there
          because CDK's default timeout is 3 seconds when you don't set one.
          If you raise the quota, change the constant, and the change shows up
          in review. I'd rather a test catch this than rely on someone
          remembering.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="2. Nothing request-specific in module scope" level={2} />
      <div class="prose">
        <p>
          This one isn't a root cause from the report. It has the same shape
          as the outcome: state from one request surviving into the next.
          Module scope in Lambda lives as long as the execution environment,
          and warm starts reuse it. The next invocation can be a different
          user.
        </p>
      </div>
      <pre class="code">{`// before: one key for everyone
const cache = new Map<string, Profile>();

export const handler = async (event: Event) => {
  const hit = cache.get("profile");
  if (hit) return json(hit);

  const profile = await loadProfile(event.userId);
  cache.set("profile", profile);
  return json(profile);
};

// after: nothing request-specific outlives the invocation
export const handler = async (event: Event) => {
  const profile = await loadProfile(event.userId);
  return json(profile);
};`}</pre>
      <div class="prose">
        <p>
          In the first version, whoever warms the container first decides what
          everyone after them sees. Module scope is still the right place for
          things that are the same for every caller, such as an SDK client or
          parsed config. If a per-user cache is worth having, make the user
          part of the key, so a lookup can't return someone else's entry.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="3. Tests that read the body, not just the status" level={2} />
      <div class="prose">
        <p>
          Cloudflare's long-context checks validated HTTP status codes and
          engine performance. The responses came back as successful, with a
          streaming body and no error frames. Nobody checked what the text said. A 200 only means the handler ran.
        </p>
      </div>
      <pre class="code">{`test("returns the caller's own profile", async () => {
  const res = await handler(eventFor("user-a"));

  expect(res.statusCode).toBe(200);
  expect(JSON.parse(res.body)).toEqual({ userId: "user-a", plan: "free" });
});

test("a second user does not see the first user's data", async () => {
  await handler(eventFor("user-a"));
  const res = await handler(eventFor("user-b"));

  expect(JSON.parse(res.body).userId).toBe("user-b");
});`}</pre>
      <div class="prose">
        <p>
          The second test runs two different callers through the same module
          instance in one process. That's how it would have caught the
          "before" handler above. A test that only asserts <code>200</code>
          passes on both versions.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="4. Job states as one union, not a few flags" level={2} />
      <div class="prose">
        <p>
          In the report, a rejected request recorded its error in one field,
          while the admission queues checked another to decide whether a
          request was finished. So a rejected request looked unfinished and
          was let through. The state was stored in a place the check didn't
          read.
        </p>
        <p>
          Flags invite this, because every new state is another boolean that
          each reader has to remember to check:
        </p>
      </div>
      <pre class="code">{`type Job = {
  done: boolean;
  failed: boolean;
  result?: string;
  error?: string;
};

function label(job: Job) {
  if (job.failed) return job.error;
  if (job.done) return job.result;
  return "waiting";
}`}</pre>
      <div class="prose">
        <p>
          A discriminated union has one field that says which state it is, and
          the data that belongs to each state sits next to it. The
          <code>never</code> in the default branch turns a forgotten case into
          a compile error:
        </p>
      </div>
      <pre class="code">{`type Job =
  | { status: "queued" }
  | { status: "running"; startedAt: number }
  | { status: "succeeded"; result: string }
  | { status: "failed"; error: string };

function assertNever(x: never): never {
  throw new Error("Unhandled job: " + JSON.stringify(x));
}

function label(job: Job): string {
  switch (job.status) {
    case "queued":
      return "waiting";
    case "running":
      return "since " + job.startedAt;
    case "succeeded":
      return job.result;
    case "failed":
      return job.error;
    default:
      return assertNever(job);
  }
}`}</pre>
      <div class="prose">
        <p>
          Add <code>{`{ status: "cancelled"; reason: string }`}</code> to the
          union and <code>label</code> stops compiling until it handles the
          new case, since <code>job</code> is no longer <code>never</code> in
          the default branch. Adding a state breaks the build instead of
          slipping through.
        </p>
      </div>
    </section>

    <section>
      <SectionHeader text="Why the detail matters" level={2} />
      <div class="prose">
        <p>
          I got all four checks from someone else's incident. Cloudflare named the context window, the pool size, the assumption, the tests that passed and the field that was never read, which is specific enough for someone on a different stack to find the same gaps.
        </p>
        <p>
          A postmortem that only said "a configuration issue occurred" wouldn't have sent me back to my timeouts.
        </p>
      </div>
    </section>
  </article>
</div>

<style>
  header h1 {
    font-family: var(--font-display);
    font-size: 2.5rem;
    font-weight: 700;
    margin-top: 1.25rem;
  }
  .backlink {
    font-family: var(--font-mono);
    font-size: 0.75rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    text-decoration: none;
    color: inherit;
    opacity: 0.55;
    transition: opacity 0.2s ease;
  }
  .backlink:hover {
    opacity: 1;
  }
  .subtitle {
    margin-top: 0.75rem;
    opacity: 0.7;
    line-height: 1.6;
  }
  .stats {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 1px;
    background: var(--border);
    border: 1px solid var(--border);
    border-radius: 12px;
    overflow: hidden;
  }
  @media (max-width: 600px) {
    .stats {
      grid-template-columns: 1fr;
    }
  }
  .stat {
    background: var(--bg);
    padding: 1rem 0.75rem;
    text-align: center;
  }
  .stat-value {
    font-family: var(--font-display);
    font-size: 1.5rem;
    font-weight: 700;
  }
  .stat-label {
    font-family: var(--font-mono);
    font-size: 0.62rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    opacity: 0.55;
    margin-top: 0.25rem;
  }
  .prose {
    display: grid;
    gap: 0.75rem;
    opacity: 0.75;
    line-height: 1.7;
    font-size: 0.925rem;
  }
  .prose code {
    font-family: var(--font-mono);
    font-size: 0.85em;
  }
  .code {
    font-family: var(--font-mono);
    font-size: 0.72rem;
    line-height: 1.5;
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 1rem;
    overflow-x: auto;
    opacity: 0.85;
    tab-size: 2;
  }
  section :global(.section-header) {
    margin-bottom: 0.75rem;
  }
</style>
