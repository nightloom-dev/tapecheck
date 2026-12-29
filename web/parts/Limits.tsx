const REMOVAL = "https://github.com/nightloom-dev/tapecheck/issues";

export const Limits = () => (
  <section id="limits" className="band know" aria-labelledby="limits-title">
    <div>
      <h2 id="limits-title">Good to know</h2>
      <p>Two sentences with years between them are easy to read the wrong way.</p>
    </div>
    <div>
      <h3>No verdict</h3>
      <p>There is no score. People learn, and facts change between two dates.</p>
    </div>
    <div>
      <h3>Listen first</h3>
      <p>We show a few lines of a machine transcript, which may contain errors. Every quote links to its source.</p>
    </div>
    <div>
      <h3>The archive has gaps</h3>
      <p>Some podcasts are missing and some names are misheard. Finding nothing does not mean nothing was said.</p>
    </div>
    <div>
      <h3>Erased after 24 hours</h3>
      <p>
        Only this browser can open what you check. For people aged 13 and over. <a href={REMOVAL}>Ask us to remove something</a>
      </p>
    </div>
  </section>
);
