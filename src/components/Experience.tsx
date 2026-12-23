import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { duration, experience, profile } from '../data';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Months counted from year 0, so dates can be placed on one linear axis
const toMonth = (ym: string) => { const [y, m] = ym.split('-').map(Number); return y * 12 + m - 1; };
const today = new Date();
const thisMonth = today.getFullYear() * 12 + today.getMonth();

// `to` is exclusive: a role that ends in August runs up to the start of September
const roles = experience.map((e) => ({ ...e, id: `role-${e.start}`, from: toMonth(e.start), to: (e.end ? toMonth(e.end) : thisMonth) + 1 }));
const axisEnd = thisMonth + 1;
const axisStart = Math.min(...roles.map((r) => r.from));
const total = axisEnd - axisStart;
const place = (month: number) => (axisEnd - month) / total; // 0 = today, 1 = first role
const years = Array.from({ length: Math.floor((axisEnd - 1) / 12) - Math.floor(axisStart / 12) }, (_, i) => Math.floor((axisEnd - 1) / 12) - i);

// Roles in normal page flow next to a to-scale timeline; scrolling moves the date back through it
const Experience = () => {
  const list = useRef<HTMLDivElement>(null);
  const ruler = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const [month, setMonth] = useState(thisMonth);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      if (!list.current || !ruler.current) return;
      const items = [...list.current.children];
      // Reading line: a little below where a role lands when it is picked from the timeline
      const line = parseFloat(getComputedStyle(items[0]).scrollMarginTop) + innerHeight * 0.2;
      const rects = items.map((el) => el.getBoundingClientRect());
      const i = Math.max(0, rects.filter((r) => r.top <= line).length - 1);
      const progress = Math.min(1, Math.max(0, (line - rects[i].top) / rects[i].height));
      const at = roles[i].to - progress * (roles[i].to - roles[i].from);
      ruler.current.style.setProperty('--at', String(place(at)));
      setActive(i);
      setMonth(Math.max(roles[i].from, Math.ceil(at) - 1));
    };
    const schedule = () => { frame ||= requestAnimationFrame(update); };
    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  return (
    <section className="stack" id="experience">
      <div className="panel head-row">
        <div><h2 data-reveal>Experience</h2><p className="small">Five roles since 2022, newest first.</p></div>
        <a className="btn dark caps" href={profile.cv} target="_blank" rel="noopener noreferrer">Full CV <span className="arrow">↗</span></a>
      </div>
      <div className="xp">
        <div className="xp-time">
          <div className="xp-date" aria-hidden="true"><span>{MONTHS[month % 12]}</span> <span>{Math.floor(month / 12)}</span></div>
          <nav className="xp-ruler" ref={ruler} aria-label="Roles by date" style={{ '--months': total } as CSSProperties}>
            {years.map((y) => <span key={y} className="xp-year small" aria-hidden="true" style={{ '--from': place(y * 12) } as CSSProperties}>{y}</span>)}
            <div className="xp-track">
              {roles.map((r, i) => (
                <a key={r.id} href={`#${r.id}`} className="caps" aria-current={i === active ? 'true' : undefined} aria-label={`${r.role}, ${r.company}, ${r.period}`}
                  style={{ '--from': place(r.to), '--len': (r.to - r.from) / total } as CSSProperties}>
                  <span>{r.short}</span>
                </a>
              ))}
              <i className="xp-now" aria-hidden="true" />
            </div>
          </nav>
        </div>
        <div className="xp-list" ref={list}>
          {roles.map((r) => (
            <article key={r.id} id={r.id} className="xp-role">
              <div className="xp-meta caps small"><span>{r.period}</span><span>{duration(r.start, r.end)}</span></div>
              <h3 data-reveal>{r.role}</h3>
              <div className="xp-org"><img src={r.logo} alt="" /><span>{r.company}, {r.place}</span></div>
              <p>{r.text}</p>
              <dl>
                {r.highlights.map((h) => <div key={h.v}><dt>{h.k}</dt><dd>{h.v}</dd></div>)}
              </dl>
              <p className="xp-tools small">{r.chips.join(', ')}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Experience;
