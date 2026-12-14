import { Link } from 'react-router-dom';
import { useStore } from '../lib/StoreProvider';
import { STORE } from '../lib/seed';
import { ProductCard } from '../components/ProductCard';
import { ArrowIcon, ClockIcon, PhoneIcon, TruckIcon } from '../components/Icons';

function SectionHead({ index, title, caption, link }: { index: string; title: string; caption: string; link: string }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-5 border-b border-white/10 pb-5">
      <div>
        <p className="label-xs">{index}</p>
        <h2 className="display mt-3 text-[clamp(1.9rem,4.2vw,3.4rem)]">{title}</h2>
        <p className="mt-3 max-w-[42ch] text-[13px] leading-relaxed text-white/40">{caption}</p>
      </div>
      <Link to={link} className="group inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.14em] text-white/55 transition-colors hover:text-white">
        View all
        <ArrowIcon className="h-4 w-4 transition-transform duration-500 group-hover:translate-x-1" />
      </Link>
    </div>
  );
}

export function Home() {
  const { materials } = useStore();
  const core = materials.filter((m) => m.category === 'core');
  const bulk = materials.filter((m) => m.category === 'bulk');

  return (
    <>
      {/* ── Editorial hero ── */}
      <section className="relative flex min-h-[100svh] flex-col justify-end overflow-hidden bg-black">
        <img
          src="/images/hero.jpg"
          alt="Board-formed concrete structure against a black sky"
          className="absolute inset-0 h-full w-full object-cover opacity-[0.72]"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(0,0,0,0.82) 0%, rgba(0,0,0,0.18) 34%, rgba(0,0,0,0.55) 68%, #000 100%)',
          }}
          aria-hidden="true"
        />
        <div className="container-page relative z-10 pb-14 pt-40 sm:pb-20">
          <div className="rise max-w-5xl" style={{ animationDelay: '80ms' }}>
            <p className="eyebrow flex flex-wrap items-center gap-x-4 gap-y-2 text-white/55">
              <span>Panipat · Haryana</span>
              <span className="h-1 w-1 rounded-full bg-white/40" aria-hidden="true" />
              <span>Direct to site since 2016</span>
            </p>
            <h1 className="display-xl mt-6 sm:mt-8">
              Built for those
              <br />
              who define
              <br />
              the skyline.
            </h1>
            <div className="mt-8 flex flex-wrap items-center gap-4 sm:mt-10">
              <Link to="/shop" className="btn btn-primary">
                Shop materials <ArrowIcon className="h-4 w-4" />
              </Link>
              <Link to="/track" className="btn btn-glass">
                Track a delivery
              </Link>
              <a
                href="https://tlc-architecture.ai.studio"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-glass"
              >
                Architecture website
              </a>
            </div>
          </div>

          <div className="mt-14 grid max-w-3xl grid-cols-2 gap-x-8 gap-y-4 border-t border-white/15 pt-5 text-[10px] uppercase tracking-[0.14em] text-white/40 sm:grid-cols-4">
            <span>Yard-direct pricing</span>
            <span>IS-grade stock</span>
            <span>Own fleet dispatch</span>
            <span className="num">+91 7495014798</span>
          </div>
        </div>
      </section>

      {/* ── Core materials ── */}
      <section className="container-page py-20 sm:py-28" id="core">
        <SectionHead
          index="01 / Core materials"
          title="Core materials"
          caption="Cement, reinforcement, brick and sand held at the Panipat yard. Counted, weighed and released the same morning."
          link="/shop?category=core"
        />
        <div className="mt-10 grid grid-cols-2 gap-x-5 gap-y-12 sm:gap-x-7 lg:grid-cols-4">
          {core.map((material) => (
            <ProductCard key={material.id} material={material} />
          ))}
        </div>
      </section>

      {/* ── Statement ── */}
      <section className="border-y border-white/10 bg-black">
        <div className="container-page py-20 sm:py-28">
          <div className="grid gap-8 lg:grid-cols-[1.55fr_0.45fr] lg:items-end">
            <h2 className="display text-[clamp(2.1rem,5.6vw,4.9rem)]">
              Engineered for the site.
              <br />
              <span className="text-white/35">Delivered by those</span>
              <br />
              who build it.
            </h2>
            <div className="border-l border-white/15 pl-6">
              <p className="text-[13px] leading-relaxed text-white/45">
                One yard. One invoice. One number to call. We load what we stock, we weigh what we load, and our own
                drivers take it to your gate.
              </p>
              <p className="label-xs mt-6">TLC INFRATECH · Panipat</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Bulk structural ── */}
      <section className="container-page py-20 sm:py-28" id="bulk">
        <SectionHead
          index="02 / Bulk structural"
          title="Bulk structural"
          caption="Aggregate, blocks and finishes for the full envelope. Tipped, palletised and batch-matched before it leaves the yard."
          link="/shop?category=bulk"
        />
        <div className="mt-10 grid grid-cols-2 gap-x-5 gap-y-12 sm:gap-x-7 lg:grid-cols-4">
          {bulk.map((material) => (
            <ProductCard key={material.id} material={material} />
          ))}
        </div>
      </section>

      {/* ── Yard ── */}
      <section id="yard" className="border-t border-white/10 bg-black">
        <div className="container-page py-20 sm:py-28">
          <div className="grid gap-12 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
            <div>
              <p className="label-xs">Our yard & dispatch hub</p>
              <h2 className="display mt-4 text-[clamp(2rem,4.6vw,3.8rem)]">
                Four acres.
                <br />
                One weighbridge.
                <br />
                No middlemen.
              </h2>
              <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-4">
                <div className="frame aspect-[4/5]">
                  <img src="/images/bricks.jpg" alt="Brick stock at the TLC yard" loading="lazy" />
                </div>
                <div className="frame mt-8 aspect-[4/5]">
                  <img src="/images/sand.jpg" alt="Screened river sand at the dispatch hub" loading="lazy" />
                </div>
              </div>
              <p className="mt-4 text-[10px] uppercase tracking-[0.14em] text-white/25">TLC Yard · Panipat</p>
            </div>

            <div className="flex flex-col justify-center">
              <div className="glass rounded-[28px] p-7 sm:p-9">
                <p className="label-xs">Dispatch hub</p>
                <p className="mt-3 text-[15px] font-semibold uppercase tracking-[0.06em]">TLC INFRATECH Yard</p>
                <p className="mt-2 text-[13px] leading-relaxed text-white/50">Panipat, Haryana</p>

                <div className="mt-7 space-y-4 border-t border-white/10 pt-6">
                  <div className="flex items-start gap-3">
                    <ClockIcon className="mt-0.5 h-4 w-4 shrink-0 text-white/35" />
                    <div>
                      <p className="label-xs">Yard hours</p>
                      <p className="mt-1 text-[13px] text-white/70">{STORE.hours}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <PhoneIcon className="mt-0.5 h-4 w-4 shrink-0 text-white/35" />
                    <div>
                      <p className="label-xs">Dispatch line</p>
                      <a href={STORE.phoneHref} className="num mt-1 block text-[13px] text-white/80 hover:text-white">
                        {STORE.phone}
                      </a>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <TruckIcon className="mt-0.5 h-4 w-4 shrink-0 text-white/35" />
                    <div>
                      <p className="label-xs">Loading bay</p>
                      <p className="mt-1 text-[13px] text-white/70">Tipper, container and 32-ft trailer access</p>
                    </div>
                  </div>
                </div>

              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Trust strip ── */}
      <section className="border-t border-white/10">
        <div className="container-page grid gap-px py-12 sm:grid-cols-3 sm:py-16">
          {[
            { k: 'Same-day', v: 'Cut-off 4pm. Loaded and gate-passed before the shift ends.' },
            { k: 'IS-grade', v: 'Physical test certificates travel with the tax invoice.' },
            { k: 'One dispatch line', v: 'The yard answers. The owner reads the tracker.' },
          ].map((item) => (
            <div key={item.k} className="border-white/10 py-6 sm:border-l sm:px-8 sm:first:border-l-0 sm:first:pl-0">
              <p className="display text-lg">{item.k}</p>
              <p className="mt-2 max-w-[28ch] text-[12px] leading-relaxed text-white/35">{item.v}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
