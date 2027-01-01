<script lang="ts">

  const siteUrl = "https://dansonkang.com";
  const botUrl = "https://t.me/sgcarparkpredict_bot";
  const title = "Predicting parking — a case study";
  const description =
    "A Singapore parking predictor that tells you whether you'll get a lot when you arrive, and doesn't answer for carparks it can't predict well: how the model, the testing and the Telegram bot work.";

  const stats = [
    { value: "5 min", label: "sampling interval" },
    { value: "3", label: "live feeds ingested" },
    { value: "15–60 min", label: "prediction horizon" },
    { value: "≥85%", label: "accuracy needed to answer" },
    { value: "<5%", label: "limit on wrong yeses" },
    { value: "6 wks", label: "of history per profile" },
  ];
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href="{siteUrl}/carpark" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:url" content="{siteUrl}/carpark" />
  <meta property="og:image" content="{siteUrl}/images/preview.jpg" />
  <meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<div class="page">
  <article>
    <header>
      <h1>Predicting parking</h1>
      <p class="subtitle">
        Every parking app in Singapore shows how many lots are free
        <em>now</em>. After a thirty-minute drive, that number is out of date.
        This bot predicts whether there will be a lot when you
        <em>arrive</em>, and doesn't answer for carparks it can't predict well
        enough. It is live on Telegram as
        <a href={botUrl} target="_blank" rel="noopener noreferrer"
          >@sgcarparkpredict_bot</a
        >.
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
      <h2>Try it</h2>
      <div class="prose">
        <p>
          The bot is live. Send it a place name or drop a location pin, and it
          answers with the carparks nearby and whether each one is likely to
          have a lot when you get there.
        </p>
      </div>
      <a href={botUrl} target="_blank" rel="noopener noreferrer"
        >Open @sgcarparkpredict_bot in Telegram →</a
      >
    </section>

    <section>
      <h2>Why the live number isn't enough</h2>
      <div class="prose">
        <p>
          Singapore publishes carpark availability as open data, and several
          apps show it: here are the lots free right now. But nobody parks right
          now. You look before leaving, drive for twenty to forty minutes, and
          by the time you arrive the number has changed.
        </p>
        <p>
          So the useful question isn't "how many lots are there?" but "will
          there be one when I arrive?". That is a forecasting problem, and one
          kind of mistake costs the user far more than the other. That
          difference shaped almost every decision below.
        </p>
      </div>
    </section>

    <section>
      <h2>Architecture</h2>
      <div class="prose">
        <p>
          There are three processes and one database. The logger runs all the
          time, the calibrator runs on a schedule, and the bot only reads.
        </p>
      </div>
      <figure
        class="arch"
        role="img"
        aria-label="LTA DataMall, data.gov.sg and NEA rainfall feeds are ingested every five minutes into Postgres. A nightly and monthly calibration sweep backtests each carpark walk-forward and writes a per-carpark config: model, yes-floor and gate. Serving uses that config to predict availability at arrival for the Telegram bot, which also reads live counts from Postgres."
      >
        <svg class="arch-h" viewBox="0 0 960 340" aria-hidden="true">
          <defs>
            <marker id="park-arrow-h" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path class="arrowhead" d="M0 0 10 5 0 10z" />
            </marker>
          </defs>
          <path class="edge" d="M200 90 H233" marker-end="url(#park-arrow-h)" />
          <path class="edge" d="M400 90 H438" marker-end="url(#park-arrow-h)" />
          <path class="edge" d="M630 90 H738" marker-end="url(#park-arrow-h)" />
          <path class="edge" d="M535 135 V208" marker-end="url(#park-arrow-h)" />
          <path class="edge" d="M630 265 H738" marker-end="url(#park-arrow-h)" />
          <path class="edge" d="M840 210 V137" marker-end="url(#park-arrow-h)" />
          <text class="edge-label" x="684" y="80" text-anchor="middle">live counts</text>
          <text class="edge-label" x="545" y="177">history</text>
          <text class="edge-label" x="684" y="255" text-anchor="middle">config</text>
          <text class="edge-label" x="830" y="177" text-anchor="end">predict(carpark, arrival)</text>

          <rect class="node" x="20" y="20" width="180" height="140" rx="12" />
          <text class="tag" x="40" y="46">Open data</text>
          <text class="title" x="40" y="72">Sources</text>
          <text class="sub" x="40" y="98">LTA DataMall</text>
          <text class="sub" x="40" y="118">data.gov.sg</text>
          <text class="sub" x="40" y="138">NEA rainfall</text>

          <rect class="node" x="235" y="45" width="165" height="90" rx="12" />
          <text class="tag" x="255" y="71">Logger</text>
          <text class="title" x="255" y="97">Ingest</text>
          <text class="sub" x="255" y="119">every 5 min</text>

          <rect class="node node-source" x="440" y="45" width="190" height="90" rx="12" />
          <text class="tag" x="460" y="71">One database</text>
          <text class="title" x="460" y="97">Postgres</text>
          <text class="sub" x="460" y="119">feeds + history</text>

          <rect class="node" x="740" y="45" width="200" height="90" rx="12" />
          <text class="tag" x="760" y="71">Read-only</text>
          <text class="title" x="760" y="97">Telegram bot</text>
          <text class="sub" x="760" y="119">cards · watches</text>

          <rect class="node" x="440" y="210" width="190" height="110" rx="12" />
          <text class="tag" x="460" y="236">Calibrator</text>
          <text class="title" x="460" y="262">Calibration</text>
          <text class="sub" x="460" y="286">nightly · monthly</text>
          <text class="sub" x="460" y="306">walk-forward test</text>

          <rect class="node" x="740" y="210" width="200" height="110" rx="12" />
          <text class="tag" x="760" y="236">Per carpark</text>
          <text class="title" x="760" y="262">Serving</text>
          <text class="sub" x="760" y="286">model · yes-floor</text>
          <text class="sub" x="760" y="306">accuracy gate</text>
        </svg>

        <svg class="arch-v" viewBox="0 0 360 756" aria-hidden="true">
          <defs>
            <marker id="park-arrow-v" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path class="arrowhead" d="M0 0 10 5 0 10z" />
            </marker>
          </defs>
          <path class="edge" d="M170 130 V158" marker-end="url(#park-arrow-v)" />
          <path class="edge" d="M170 246 V274" marker-end="url(#park-arrow-v)" />
          <path class="edge" d="M170 362 V390" marker-end="url(#park-arrow-v)" />
          <path class="edge" d="M170 496 V524" marker-end="url(#park-arrow-v)" />
          <path class="edge" d="M170 630 V658" marker-end="url(#park-arrow-v)" />
          <path class="edge" d="M320 319 H340 V703 H322" marker-end="url(#park-arrow-v)" />
          <text class="edge-label" x="180" y="380">history</text>
          <text class="edge-label" x="180" y="514">config</text>
          <text class="edge-label" x="180" y="648">predict()</text>
          <text class="edge-label" transform="translate(345 511) rotate(90)" text-anchor="middle">live counts</text>

          <rect class="node" x="20" y="10" width="300" height="120" rx="12" />
          <text class="tag" x="40" y="36">Open data</text>
          <text class="title" x="40" y="62">Sources</text>
          <text class="sub" x="40" y="88">LTA DataMall · data.gov.sg</text>
          <text class="sub" x="40" y="108">NEA rainfall</text>

          <rect class="node" x="20" y="160" width="300" height="86" rx="12" />
          <text class="tag" x="40" y="184">Logger</text>
          <text class="title" x="40" y="210">Ingest</text>
          <text class="sub" x="40" y="232">every 5 min</text>

          <rect class="node node-source" x="20" y="276" width="300" height="86" rx="12" />
          <text class="tag" x="40" y="300">One database</text>
          <text class="title" x="40" y="326">Postgres</text>
          <text class="sub" x="40" y="348">feeds + history</text>

          <rect class="node" x="20" y="392" width="300" height="104" rx="12" />
          <text class="tag" x="40" y="416">Calibrator</text>
          <text class="title" x="40" y="442">Calibration</text>
          <text class="sub" x="40" y="466">nightly · monthly</text>
          <text class="sub" x="40" y="486">walk-forward backtest</text>

          <rect class="node" x="20" y="526" width="300" height="104" rx="12" />
          <text class="tag" x="40" y="550">Per carpark</text>
          <text class="title" x="40" y="576">Serving</text>
          <text class="sub" x="40" y="600">model · yes-floor</text>
          <text class="sub" x="40" y="620">accuracy gate</text>

          <rect class="node" x="20" y="660" width="300" height="86" rx="12" />
          <text class="tag" x="40" y="684">Read-only</text>
          <text class="title" x="40" y="710">Telegram bot</text>
          <text class="sub" x="40" y="732">cards · watches · feedback</text>
        </svg>
      </figure>
      <div class="prose">
        <p>
          Everything runs in Docker on one small VM. It shares a Postgres
          instance with another project of mine, so I don't pay for a second
          one. One script deploys it: it rebuilds the bot, then checks that a fresh
          reading came in. Database migrations run in their own container before
          the logger or the bot starts. I added that step after a release where the
          logger created a column that the bot read. If the bot started first,
          it crashed.
        </p>
      </div>
    </section>

    <section>
      <h2>Problem 1: a wrong yes is worse than a wrong no</h2>
      <div class="prose">
        <p>
          A wrong "no" costs the user one tap, because they scroll to the next
          carpark. A wrong "yes" sends them across the island to a full one, and
          that is the mistake that makes someone delete the bot. So the model
          treats a wrong "yes" as much worse.
        </p>
        <p>
          The prediction starts from a profile: what this carpark usually looks
          like at this time of the week. It then adjusts for how different today
          is. That adjustment fades with time, because today's reading says a
          lot about fifteen minutes from now and very little about an hour from
          now. The number of lots shown comes from the profile's median. The
          green, amber or red <em>band</em>, which is what the user acts on,
          comes from the lower quartile, so it is pessimistic on purpose.
        </p>
        <p>
          That wasn't enough on its own. The first rule was the same everywhere:
          say "likely" if the prediction is at least twenty lots or eight
          percent of capacity, whichever is larger. One 51-lot carpark in the
          backtest showed the problem. The rule needed only twenty predicted
          lots, but the predictions were off by about thirteen on average, so a
          "yes" there was wrong four times in five. Now every carpark has its
          own threshold, set on data the model wasn't trained on. It is the
          smallest value that would have given no dangerous "yes" in the
          validation week.
        </p>
      </div>
    </section>

    <section>
      <h2>Problem 2: when not to answer</h2>
      <div class="prose">
        <p>
          Carparks behave too differently for one model. A steady office carpark
          repeats its weekly pattern almost exactly, so the profile alone works
          best. Others change from week to week, and for those the best
          short-term guess is simply that nothing will change from now. So three
          candidate models compete for each carpark, and the one with the lowest
          error in a validation week wins. That week is part of the training
          period and is never used as test data.
        </p>
        <p>
          Some carparks can't be predicted well by any of the three, and
          accepting that was the more useful decision. Each carpark is tested
          walk-forward, which means training on past weeks and predicting the
          next one, over and over. To be allowed to answer, it needs at least
          85% of its bands right and fewer than 5% dangerous "yes" answers, from
          fifteen to sixty minutes ahead. A carpark that fails is switched off,
          and its card says "not enough signal" instead of guessing.
        </p>
        <p>
          This means the bot covers fewer carparks, and I was reluctant to give
          that up. But if it always answered, people would run into its bad
          guesses and stop trusting the good ones.
        </p>
      </div>
    </section>

    <section>
      <h2>Problem 3: the bot asked too much first</h2>
      <div class="prose">
        <p>
          The first version of the bot asked for a destination, then asked when
          you would arrive, then answered. That put a question between the user
          and the answer, and it was where
          conversations stopped.
        </p>
        <p>
          Now the bot answers for "leaving now" as soon as it knows the
          destination, and the arrival times are a row of buttons on the card.
          You change the time after seeing an answer, not before. I also fixed
          taps on old buttons, or on buttons from someone else's card. They used
          to do nothing, so the bot looked broken. Now it says what happened.
        </p>
        <p>
          I thought about sending a reminder to people who stopped halfway. I
          didn't, because silence after a card usually means it worked: the user
          tapped Navigate and drove off. A prediction is also out of date within
          minutes, so a nudge ten minutes later is no use. Instead, each query
          records how far it got, including destinations the bot couldn't find.
          Now I can see which searches fail before a user has to complain.
        </p>
      </div>
    </section>

    <section>
      <h2>What it doesn't do yet</h2>
      <div class="prose">
        <p>
          The main limit is capacity. The open feeds give total lots for public
          housing carparks but not for most private ones. Without a total, the
          bot can't tell how full a carpark is, so malls and much of the city
          centre get "not enough signal" whatever their pattern is like. The
          next thing I plan to build is an estimate of capacity from the highest
          counts seen over months of readings. Until then, the bot is useful in
          the housing estates and much less so at malls.
        </p>
        <p>
          Rainfall is recorded but not used yet. Rain may well fill carparks
          faster, and that is cheap to test, but it will only go in if it
          improves accuracy on data the model hasn't seen. After each predicted
          arrival, the bot also asks for a thumbs-up or thumbs-down. That may be
          the most valuable part of the system, because the open data doesn't
          say whether someone found a lot.
        </p>
      </div>
    </section>

    <section>
      <h2>Stack</h2>
      <div class="prose">
        <p>
          TypeScript · Node · Postgres · grammY · Docker · LTA DataMall ·
          data.gov.sg · OneMap
        </p>
        <p>
          <a href={botUrl} target="_blank" rel="noopener noreferrer"
            >Open the bot in Telegram →</a
          >
        </p>
      </div>
    </section>
  </article>
</div>
