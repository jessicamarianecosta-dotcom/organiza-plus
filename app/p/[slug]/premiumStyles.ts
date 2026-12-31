// Estilos da página premium do profissional (/p/[slug]).
// Todas as cores saem de 6 variáveis da paleta do tema (--p, --dk, --md, --lt, --pale, --glow),
// que o componente preenche com o theme_color escolhido no painel. O resto é derivado delas.
export const PREMIUM_CSS = String.raw`

/* Cores da profissão: só estas variáveis mudam de uma profissão para outra */
.pp{
  /* paleta do tema (vem do theme_color que a profissional escolhe no painel) */
  --p:#2E7D4F; --dk:#0E2A1B; --md:#1F5C39; --lt:#8FD6A8; --pale:#DCEBD2; --glow:#EEF5EA;
  /* tudo abaixo é derivado da paleta: trocar o tema muda a página inteira */
  --dk2:color-mix(in srgb,var(--dk) 82%,var(--md));
  --cream:color-mix(in srgb,var(--glow) 45%,#FAF8F2); --cream2:color-mix(in srgb,var(--pale) 40%,#F4F1EA);
  --ink:color-mix(in srgb,var(--dk) 70%,#111); --muted:color-mix(in srgb,var(--md) 45%,#5d5d5d);
  --line:color-mix(in srgb,var(--pale) 70%,#fff); --onDk:#F7F4EC; --gold:#C9A24D;
  --serif:var(--font-serif,Georgia,serif); --sans:var(--font-sans,system-ui,sans-serif);
  --ease:cubic-bezier(.22,1,.36,1); --ease2:cubic-bezier(.65,0,.35,1);
}
.pp *,.pp *::before,.pp *::after{box-sizing:border-box;margin:0;padding:0}
.pp{font-family:var(--sans);min-height:100vh;background:var(--cream);color:var(--ink);line-height:1.6;overflow-x:clip;-webkit-font-smoothing:antialiased}
.pp :where(img){display:block;max-width:100%}
.pp :where(button){font:inherit;color:inherit;background:none;border:0;cursor:pointer;-webkit-tap-highlight-color:transparent}
.pp :where(a){color:inherit;text-decoration:none}
.wrap{width:min(1120px,100% - 40px);margin-inline:auto}
.serif{font-family:var(--serif)}
.eyebrow{display:inline-flex;align-items:center;gap:8px;font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--p)}
.eyebrow::before{content:"";width:22px;height:1.5px;background:currentColor;opacity:.6}
.pp h2.title{font-family:var(--serif);font-weight:500;font-size:clamp(30px,6.4vw,52px);line-height:1.08;letter-spacing:-.02em;margin:12px 0 14px}
h2.title em{font-style:italic;color:var(--p)}
.lead{color:var(--muted);font-size:clamp(15px,2.2vw,17px);max-width:34em}
.pp section{position:relative}
.pad{padding:clamp(72px,12vw,130px) 0}

/* ===== revelar ao rolar ===== */
.rv{opacity:0;transform:translateY(18px);transition:opacity .8s var(--ease),transform .8s var(--ease)}
.rv.on{opacity:1;transform:none}
.mask{display:inline-block;overflow:hidden;vertical-align:top;padding-bottom:.08em}
.mask>span{display:inline-block;transform:translateY(105%);transition:transform .9s var(--ease)}
.on .mask>span,.mask.on>span,.go .mask>span{transform:none}

/* ===== barra de leitura ===== */
#progress{position:fixed;top:0;left:0;height:3px;width:100%;transform-origin:left;transform:scaleX(0);background:linear-gradient(90deg,var(--lt),var(--gold));z-index:300}

/* ===== abertura ===== */
#intro{position:fixed;inset:0;z-index:500;background:var(--dk);display:grid;place-items:center;transition:opacity .7s ease .1s}
#intro.out{opacity:0;pointer-events:none}
#intro .mono{width:112px;height:112px;position:relative}
#intro svg{width:100%;height:100%;overflow:visible}
#intro .ring{fill:none;stroke:var(--lt);stroke-width:1.6;stroke-dasharray:330;stroke-dashoffset:330;animation:draw 1s var(--ease2) .15s forwards}
#intro .leaf{fill:var(--lt);transform-origin:56px 30px;transform:scale(0) rotate(-30deg);animation:leaf .6s var(--ease) .75s forwards}
#intro .ini{font-family:var(--serif);font-size:38px;fill:var(--onDk);opacity:0;animation:fade .6s ease .55s forwards}
#intro .nm{position:absolute;top:calc(50% + 78px);left:50%;transform:translateX(-50%);white-space:nowrap;color:var(--onDk);font-family:var(--serif);font-size:20px;letter-spacing:.02em;text-align:center}
#intro .nm small{display:block;font-family:var(--sans);font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:var(--lt);margin-top:6px}
#intro .nm span{display:inline-block;opacity:0;transform:translateY(10px);animation:up .5s var(--ease) forwards}
#intro .skip{position:absolute;bottom:max(26px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);color:#ffffff70;font-size:12px;letter-spacing:.08em}
@keyframes draw{to{stroke-dashoffset:0}}
@keyframes leaf{to{transform:scale(1) rotate(0)}}
@keyframes fade{to{opacity:1}}
@keyframes up{to{opacity:1;transform:none}}
#flyer{position:fixed;z-index:510;pointer-events:none;transition:transform .85s var(--ease2)}
/* o monograma que voa até o menu sai de dentro de #intro: repete as cores dele aqui */
#flyer svg{width:100%;height:100%;overflow:visible}
#flyer .ring{fill:none;stroke:var(--lt);stroke-width:1.6}
#flyer .leaf{fill:var(--lt)}
#flyer .ini{font-family:var(--serif);font-size:38px;fill:var(--onDk)}
.v-nutri #flyer .ring{stroke:var(--p)}.v-nutri #flyer .leaf{fill:var(--p)}.v-nutri #flyer .ini{fill:var(--dk)}

/* ===== menu ===== */
.nav{position:fixed;top:12px;left:50%;transform:translateX(-50%);width:min(1120px,100% - 20px);z-index:200;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 8px 8px 12px;border-radius:999px;transition:background .4s,box-shadow .4s,backdrop-filter .4s,color .4s;color:var(--onDk)}
.nav.solid{background:color-mix(in srgb,var(--cream) 84%,transparent);backdrop-filter:blur(16px) saturate(1.4);-webkit-backdrop-filter:blur(16px) saturate(1.4);box-shadow:0 10px 30px -14px color-mix(in srgb,var(--dk) 35%,transparent);color:var(--ink)}
.brand{display:flex;align-items:center;gap:10px;min-width:0}
.brand .m{width:38px;height:38px;flex:none}
.brand .m svg{width:100%;height:100%}
.brand b{font-family:var(--serif);font-weight:500;font-size:17px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.brand small{display:block;font-size:11px;opacity:.7;margin-top:-3px}
.nav-r{display:flex;align-items:center;gap:6px}
.som{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;border:1px solid currentColor;opacity:.75;transition:.3s}
.som svg{width:18px;height:18px}
.som .on{display:none}.som[aria-pressed="true"] .on{display:block}.som[aria-pressed="true"] .off{display:none}
.som[aria-pressed="true"]{opacity:1;background:var(--p);border-color:var(--p);color:#fff}
.btn{position:relative;display:inline-flex;align-items:center;justify-content:center;gap:10px;height:48px;padding:0 22px;border-radius:999px;font-weight:800;font-size:15px;overflow:hidden;transition:transform .3s var(--ease),box-shadow .3s}
.btn:active{transform:scale(.97)}
.btn-p{background:var(--p);color:#fff;box-shadow:0 10px 26px -10px color-mix(in srgb,var(--p) 90%,transparent)}
.btn-p::after{content:"";position:absolute;top:0;left:-60%;width:40%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.35),transparent);transform:skewX(-20deg);animation:shine 4.5s ease-in-out 2.5s infinite}
@keyframes shine{0%,70%{left:-60%}100%{left:130%}}
.btn-l{background:rgba(255,255,255,.08);color:var(--onDk);border:1px solid rgba(255,255,255,.22)}
.btn .arr{width:26px;height:26px;border-radius:50%;background:#fff;color:var(--p);display:grid;place-items:center;margin-right:-10px;transition:transform .3s var(--ease)}
.btn:hover .arr{transform:rotate(-45deg)}
.nav .btn{height:40px;padding:0 16px;font-size:13.5px}

/* ===== topo ===== */
.hero{background:var(--dk);color:var(--onDk);overflow:hidden;padding:96px 0 0;isolation:isolate}
.aurora{position:absolute;inset:-20%;z-index:-1;filter:blur(60px);opacity:.55}
.aurora i{position:absolute;border-radius:50%;animation:drift 18s ease-in-out infinite alternate}
.aurora i:nth-child(1){width:46vmax;height:46vmax;left:-10%;top:-10%;background:var(--p)}
.aurora i:nth-child(2){width:36vmax;height:36vmax;right:-8%;top:20%;background:var(--md);animation-duration:22s}
.aurora i:nth-child(3){width:28vmax;height:28vmax;left:30%;bottom:-12%;background:color-mix(in srgb,var(--p) 60%,var(--dk));opacity:.7;animation-duration:26s}
@keyframes drift{to{transform:translate(6%,8%) scale(1.15)}}
.grain{position:absolute;inset:0;z-index:-1;opacity:.07;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)'/%3E%3C/svg%3E")}
.hero-g{display:grid;gap:34px;align-items:end}
@media(min-width:900px){.hero-g{grid-template-columns:1.05fr .95fr;gap:56px;align-items:center;min-height:calc(100svh - 96px)}}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:22px}
.chip{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:700;padding:6px 12px;border-radius:999px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14);color:#ffffffcc;opacity:0;transform:translateY(8px) scale(.94);transition:.6s var(--ease)}
.chip svg{width:13px;height:13px}
.go .chip{opacity:1;transform:none}
.prof{font-size:13px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--lt);min-height:1.4em;font-variant-numeric:tabular-nums}
.hero h1{font-family:var(--serif);font-weight:400;font-size:clamp(46px,12vw,92px);line-height:.98;letter-spacing:-.035em;margin:10px 0 16px}
.hero h1 .mask:nth-child(2)>span{transition-delay:.12s}
.hero h1 .mask:nth-child(3)>span{transition-delay:.24s}
.hl{font-family:var(--serif);font-style:italic;font-size:clamp(20px,4.6vw,28px);line-height:1.3;color:color-mix(in srgb,var(--glow) 85%,#fff);max-width:22em}
.mark{position:relative;white-space:nowrap}
.mark::after{content:"";position:absolute;left:-2px;right:-2px;bottom:.08em;height:.38em;background:color-mix(in srgb,var(--lt) 32%,transparent);border-radius:3px;z-index:-1;transform:scaleX(0);transform-origin:left;transition:transform .9s var(--ease) 1.1s}
.go .mark::after{transform:scaleX(1)}
.hl,.sub,.ctas{opacity:0;transform:translateY(14px);transition:.8s var(--ease)}
.go .hl{opacity:1;transform:none;transition-delay:.45s}
.sub{color:#ffffff99;margin:16px 0 28px;max-width:30em;font-size:15.5px}
.go .sub{opacity:1;transform:none;transition-delay:.6s}
.ctas{display:flex;flex-wrap:wrap;gap:10px}
.go .ctas{opacity:1;transform:none;transition-delay:.75s}
.photo{position:relative;justify-self:center;width:min(100%,440px)}
.frame{position:relative;aspect-ratio:3/4}
.arch{position:absolute;inset:0;border-radius:999px 999px 28px 28px;overflow:hidden;clip-path:inset(100% 0 0 0 round 999px 999px 28px 28px);transition:clip-path 1.4s var(--ease2) .2s;background:var(--md)}
.go .arch{clip-path:inset(0 0 0 0 round 999px 999px 28px 28px)}
.arch img{width:100%;height:100%;object-fit:cover;object-position:50% 15%;transform:scale(1.18);transition:transform 2.6s var(--ease) .2s}
.go .arch img{transform:scale(1.04)}
.arch::after{content:"";position:absolute;inset:0;background:linear-gradient(0deg,color-mix(in srgb,var(--dk) 55%,transparent),transparent 40%)}
.orbit{position:absolute;inset:-14px;border-radius:999px 999px 36px 36px;border:1px solid color-mix(in srgb,var(--lt) 35%,transparent);opacity:0;transition:opacity 1s 1.2s}
.go .orbit{opacity:1}
/* os selos ficam numa fileira embaixo da foto, nunca em cima da pessoa */
.floats{position:relative;z-index:2;display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:20px}
.float{position:relative;display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:16px;background:rgba(247,244,236,.94);color:var(--ink);box-shadow:0 18px 40px -16px rgba(0,0,0,.5);font-size:13px;line-height:1.25;opacity:0;transform:translateY(14px) scale(.95);transition:.8s var(--ease)}
.float b{display:block;font-size:14px}
.go .float{opacity:1;transform:none}
.f1{transition-delay:1.3s!important;animation:bob 6s ease-in-out 2.4s infinite}
.f2{transition-delay:1.5s!important;animation:bob 7s ease-in-out 3s infinite reverse}
@keyframes bob{50%{translate:0 -7px}}
.dot{width:9px;height:9px;border-radius:50%;background:#2fbf6a;box-shadow:0 0 0 0 rgba(47,191,106,.6);animation:ping 2s infinite;flex:none}
@keyframes ping{70%{box-shadow:0 0 0 9px rgba(47,191,106,0)}100%{box-shadow:0 0 0 0 rgba(47,191,106,0)}}
.ic{width:34px;height:34px;border-radius:10px;background:var(--glow);color:var(--p);display:grid;place-items:center;flex:none}
.ic svg{width:18px;height:18px}
.cue{display:flex;justify-content:center;padding:26px 0 30px}
.cue span{width:24px;height:38px;border:1.5px solid #ffffff55;border-radius:14px;position:relative}
.cue span::after{content:"";position:absolute;left:50%;top:7px;width:3px;height:7px;margin-left:-1.5px;border-radius:2px;background:var(--lt);animation:scroll 1.8s ease-in-out infinite}
@keyframes scroll{60%{transform:translateY(12px);opacity:0}100%{opacity:0}}
@media(min-width:900px){.cue{position:absolute;left:0;right:0;bottom:0}}

/* ===== faixa correndo ===== */
.marquee{background:var(--p);color:#fff;overflow:hidden;padding:14px 0;transform:rotate(-1.4deg) scale(1.03);margin:-14px 0 0;position:relative;z-index:2}
.marquee .t{display:flex;width:max-content;animation:mq 28s linear infinite}
.marquee span{font-family:var(--serif);font-style:italic;font-size:20px;padding:0 18px;white-space:nowrap;display:flex;align-items:center;gap:36px}
.marquee span::after{content:"✦";font-style:normal;font-size:12px;color:var(--lt)}
@keyframes mq{to{transform:translateX(-50%)}}

/* ===== respire ===== */
.breathe{background:var(--cream)}
.br-g{display:grid;gap:34px;align-items:center}
@media(min-width:900px){.br-g{grid-template-columns:1fr 1fr}}
.bcircle{position:relative;width:min(78vw,340px);aspect-ratio:1;margin:0 auto;display:grid;place-items:center}
.bcircle .r{position:absolute;inset:0;border-radius:50%;border:1px solid var(--pale)}
.bcircle .r:nth-child(2){inset:12%}.bcircle .r:nth-child(3){inset:24%}
.bcircle .core{position:absolute;inset:30%;border-radius:50%;background:radial-gradient(circle at 35% 30%,var(--lt),var(--p) 70%);box-shadow:0 30px 60px -20px color-mix(in srgb,var(--p) 60%,transparent),inset 0 -10px 30px color-mix(in srgb,var(--dk) 25%,transparent);transform:scale(.72);transition:transform 4s cubic-bezier(.45,0,.55,1)}
.bcircle .halo{position:absolute;inset:18%;border-radius:50%;background:radial-gradient(circle,color-mix(in srgb,var(--lt) 45%,transparent),transparent 70%);transform:scale(.7);opacity:.6;transition:transform 4s cubic-bezier(.45,0,.55,1)}
.bcircle.in .core,.bcircle.hold .core{transform:scale(1.18)}
.bcircle.in .halo,.bcircle.hold .halo{transform:scale(1.35)}
.bcircle.out .core{transition-duration:6s}.bcircle.out .halo{transition-duration:6s}
.bword{position:relative;z-index:2;font-family:var(--serif);font-size:26px;color:#fff;text-align:center;line-height:1.1;text-shadow:0 2px 12px rgba(0,0,0,.2)}
.bword small{display:block;font-family:var(--sans);font-size:11px;letter-spacing:.06em;text-transform:uppercase;opacity:.8;margin-top:6px;font-variant-numeric:tabular-nums}
.bcircle .idle{animation:idle 5s ease-in-out infinite}
@keyframes idle{0%,100%{transform:scale(.92)}50%{transform:scale(1.02)}}
.ticks{display:flex;gap:6px;justify-content:center;margin-top:20px}
.ticks i{width:28px;height:4px;border-radius:2px;background:var(--pale);overflow:hidden;position:relative}
.ticks i b{position:absolute;inset:0;background:var(--p);transform:scaleX(0);transform-origin:left}

/* ===== frase que acende ===== */
.quote{background:var(--cream);padding:40px 0 clamp(80px,12vw,130px);text-align:center}
.quote p{font-family:var(--serif);font-size:clamp(28px,6.6vw,54px);line-height:1.18;letter-spacing:-.015em;max-width:19em;margin:0 auto}
.quote p span{opacity:.14;transition:opacity .25s linear,color .25s}
.quote p span.lit{opacity:1}
.quote p span.em{font-style:italic;color:var(--p)}

/* ===== fio que se desenha ===== */
.flow{position:relative}
#fio{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0;overflow:visible}
#fio path.base{fill:none;stroke:var(--pale);stroke-width:1.2}
#fio path.draw{fill:none;stroke:var(--p);stroke-width:1.6;stroke-linecap:round}
#fio circle.tip{fill:var(--gold);filter:drop-shadow(0 0 6px rgba(201,162,77,.9))}
.flow>section{z-index:1}

/* ===== sobre ===== */
.about-g{display:grid;gap:40px;align-items:center}
@media(min-width:900px){.about-g{grid-template-columns:.9fr 1.1fr;gap:70px}}
.about-ph{position:relative;border-radius:28px;overflow:hidden;aspect-ratio:4/5;box-shadow:0 40px 80px -40px color-mix(in srgb,var(--dk) 55%,transparent)}
.about-ph img{position:absolute;inset:-8% 0;width:100%;height:116%;object-fit:cover;object-position:50% 30%;will-change:transform}
.about-col{position:relative}
.about-col .tag{margin-top:12px;background:var(--dk);color:var(--onDk);border-radius:18px;padding:14px 16px;display:flex;align-items:center;gap:12px}
.about-col .tag .ic{background:color-mix(in srgb,var(--lt) 18%,transparent);color:var(--lt)}
.bio{font-size:16.5px;color:color-mix(in srgb,var(--ink) 85%,#fff);margin:6px 0 24px}
.vals{list-style:none;display:grid;gap:12px}
.vals li{display:flex;align-items:center;gap:12px;font-weight:700;font-size:15px}
.chk{width:28px;height:28px;flex:none}
.chk circle{fill:var(--glow);stroke:var(--pale)}
.chk path{fill:none;stroke:var(--p);stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:20;stroke-dashoffset:20;transition:stroke-dashoffset .6s var(--ease)}
.vals li.on .chk path{stroke-dashoffset:0}
.facts{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:28px}
.fact{background:#fff;border:1px solid var(--line);border-radius:18px;padding:14px 12px;text-align:center}
.fact b{display:block;font-family:var(--serif);font-size:26px;font-weight:500;color:var(--p);line-height:1.1;font-variant-numeric:tabular-nums}
.fact span{font-size:12px;color:var(--muted);line-height:1.25;display:block;margin-top:4px}

/* ===== especialidades ===== */
.specs{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-top:34px}
@media(min-width:700px){.specs{grid-template-columns:repeat(4,1fr);gap:14px}}
.spec{position:relative;background:#fff;border:1px solid var(--line);border-radius:20px;padding:18px 16px;overflow:hidden;transition:transform .5s var(--ease),box-shadow .5s,border-color .4s;transform-style:preserve-3d}
.spec .e{width:44px;height:44px;border-radius:14px;background:var(--glow);display:grid;place-items:center;font-size:22px;margin-bottom:12px;transition:transform .5s var(--ease)}
.spec b{font-size:15.5px;display:block;line-height:1.25}
.spec small{font-size:12.5px;color:var(--muted)}
.spec::before{content:"";position:absolute;inset:auto -30% -60% auto;width:120px;height:120px;border-radius:50%;background:radial-gradient(circle,color-mix(in srgb,var(--p) 16%,transparent),transparent 70%);transition:transform .6s var(--ease)}
.spec:hover,.spec.tap{box-shadow:0 22px 40px -22px color-mix(in srgb,var(--dk) 45%,transparent);border-color:var(--lt)}
.spec:hover .e,.spec.tap .e{transform:rotate(-8deg) scale(1.08)}
.spec:hover::before,.spec.tap::before{transform:scale(2.2)}

/* ===== diferenciais (cartões empilhados) ===== */
.diff{background:transparent}
.stack{margin-top:34px;display:grid;gap:18px;padding-bottom:20px}
.card{position:sticky;top:calc(88px + var(--i) * 12px);border-radius:26px;padding:26px 22px 24px;background:var(--dk);color:var(--onDk);min-height:210px;overflow:hidden;transform-origin:50% 0;will-change:transform;box-shadow:0 -12px 30px -20px rgba(0,0,0,.5)}
.card:nth-child(even){background:var(--dk2)}
.card .lum{position:absolute;inset:0;border-radius:inherit;padding:1px;background:conic-gradient(from var(--a,0deg),transparent 0 70%,color-mix(in srgb,var(--lt) 90%,transparent) 80%,rgba(201,162,77,.8) 85%,transparent 92%);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;animation:spinb 7s linear infinite;pointer-events:none}
@keyframes spinb{to{--a:360deg}}
.card .n{font-family:var(--serif);font-style:italic;font-size:15px;color:var(--lt)}
.card .e{font-size:30px;margin:14px 0 8px}
.card h3{font-family:var(--serif);font-weight:500;font-size:clamp(24px,5vw,32px);line-height:1.15;margin-bottom:8px}
.card p{color:#ffffffb0;font-size:15px;max-width:30em}
.card .big{position:absolute;right:-10px;bottom:-34px;font-family:var(--serif);font-size:150px;line-height:1;color:rgba(255,255,255,.05)}
@media(min-width:900px){.stack{grid-template-columns:1fr;max-width:760px;margin-inline:auto}}

/* ===== galeria ===== */
.gal{background:var(--cream2);overflow:hidden}
.track{display:flex;gap:14px;padding:6px 20px 8px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;cursor:grab;margin-top:30px}
.track::-webkit-scrollbar{display:none}
.track.drag{cursor:grabbing;scroll-snap-type:none}
.shot{flex:0 0 min(78vw,380px);aspect-ratio:4/5;border-radius:24px;overflow:hidden;position:relative;scroll-snap-align:center;transform:scale(.92);opacity:.7;transition:transform .6s var(--ease),opacity .6s}
.shot.cur{transform:none;opacity:1}
.shot img{position:absolute;inset:0;width:118%;height:100%;object-fit:cover;max-width:none;left:-9%;will-change:transform}
.shot figcaption{position:absolute;left:12px;bottom:12px;background:color-mix(in srgb,var(--dk) 72%,transparent);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);color:#fff;font-size:12.5px;font-weight:700;padding:6px 12px;border-radius:999px}
.shot.video::before{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(0deg,color-mix(in srgb,var(--dk) 50%,transparent),transparent 50%)}
.play{position:absolute;z-index:2;left:50%;top:50%;width:64px;height:64px;margin:-32px 0 0 -32px;border-radius:50%;background:rgba(247,244,236,.9);display:grid;place-items:center;color:var(--p)}
.play::before{content:"";position:absolute;inset:-8px;border-radius:50%;border:1px solid rgba(247,244,236,.7);animation:ring 2.2s ease-out infinite}
@keyframes ring{to{transform:scale(1.5);opacity:0}}
.gal-nav{display:flex;align-items:center;justify-content:center;gap:16px;margin-top:22px}
.circ{width:44px;height:44px;border-radius:50%;border:1.5px solid color-mix(in srgb,var(--p) 35%,transparent);color:var(--p);display:grid;place-items:center;transition:.3s}
.circ:active{background:var(--p);color:#fff}
.circ svg{width:18px;height:18px}
.count{font-family:var(--serif);font-size:15px;color:var(--muted);font-variant-numeric:tabular-nums;min-width:58px;text-align:center}
.count b{color:var(--ink);font-weight:500}
#lb{position:fixed;inset:0;z-index:600;background:rgba(8,20,12,.92);display:grid;place-items:center;padding:20px;opacity:0;pointer-events:none;transition:opacity .35s}
#lb.open{opacity:1;pointer-events:auto}
#lb img{max-height:84vh;border-radius:16px;transform:scale(.9);transition:transform .45s var(--ease)}
#lb.open img{transform:none}
#lb .x{position:absolute;top:max(16px,env(safe-area-inset-top));right:16px;color:#fff;border:1px solid #ffffff44;width:44px;height:44px;border-radius:50%;display:grid;place-items:center}

/* ===== depoimentos (estilo stories) ===== */
.dep{background:var(--cream);text-align:center}
.story{position:relative;max-width:560px;margin:34px auto 0;background:#fff;border:1px solid var(--line);border-radius:28px;padding:22px 22px 26px;box-shadow:0 30px 60px -36px color-mix(in srgb,var(--dk) 40%,transparent);user-select:none;-webkit-user-select:none;touch-action:pan-y}
.bars{display:flex;gap:5px;margin-bottom:22px}
.bars i{flex:1;height:3px;border-radius:2px;background:var(--pale);overflow:hidden}
.bars i b{display:block;height:100%;background:var(--p);transform:scaleX(0);transform-origin:left}
.bars i.done b{transform:scaleX(1)}
.st-body{min-height:190px;display:grid;place-items:center;transition:opacity .35s,transform .35s var(--ease)}
.st-body.swap{opacity:0;transform:translateY(8px)}
.st-text{font-family:var(--serif);font-size:clamp(20px,4.6vw,25px);line-height:1.45;font-style:italic}
.pen{position:relative;display:inline;white-space:nowrap}
.pen svg{position:absolute;left:-8%;top:-30%;width:116%;height:160%;overflow:visible;pointer-events:none}
.pen path{fill:none;stroke:var(--gold);stroke-width:2;stroke-linecap:round;stroke-dasharray:420;stroke-dashoffset:420}
.pen.draw path{animation:pen .9s var(--ease2) .5s forwards}
@keyframes pen{to{stroke-dashoffset:0}}
.who{display:flex;align-items:center;justify-content:center;gap:10px;margin-top:20px;font-size:14px;font-weight:800;color:var(--p)}
.who i{width:36px;height:36px;border-radius:50%;background:var(--p);color:#fff;font-family:var(--serif);font-style:normal;font-size:16px;display:grid;place-items:center}
.st-ctl{display:flex;align-items:center;justify-content:center;gap:14px;margin-top:18px}
.ex-note{font-size:12px;color:var(--muted);margin-top:14px}

/* ===== chamada ===== */
.cta{background:var(--dk);color:var(--onDk);text-align:center;overflow:hidden;isolation:isolate}
.cta p.q{font-family:var(--serif);font-style:italic;font-size:clamp(26px,6vw,46px);line-height:1.2;max-width:18em;margin:0 auto 30px}
.cta .rings{position:absolute;inset:0;z-index:-1;display:grid;place-items:center}
.cta .rings i{position:absolute;width:300px;height:300px;border:1px solid color-mix(in srgb,var(--lt) 18%,transparent);border-radius:50%;animation:grow 7s linear infinite}
.cta .rings i:nth-child(2){animation-delay:-2.3s}.cta .rings i:nth-child(3){animation-delay:-4.6s}
@keyframes grow{from{transform:scale(.4);opacity:1}to{transform:scale(3.4);opacity:0}}

/* ===== agendamento ===== */
.book{background:var(--cream)}
.bk{max-width:640px;margin:34px auto 0;background:#fff;border:1px solid var(--line);border-radius:30px;padding:clamp(18px,4vw,30px);box-shadow:0 40px 80px -50px color-mix(in srgb,var(--dk) 50%,transparent);position:relative;overflow:hidden}
.steps{display:flex;align-items:center;gap:6px;margin-bottom:22px}
.steps i{flex:1;height:4px;border-radius:2px;background:var(--pale);position:relative;overflow:hidden}
.steps i::after{content:"";position:absolute;inset:0;background:var(--p);transform:scaleX(0);transform-origin:left;transition:transform .6s var(--ease)}
.steps i.on::after{transform:scaleX(1)}
.lbl{font-size:12px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);margin:4px 0 10px}
.mods{display:grid;gap:10px}
@media(min-width:560px){.mods{grid-template-columns:1fr 1fr}}
.mod{display:flex;align-items:center;gap:12px;text-align:left;padding:14px;border-radius:18px;border:1.5px solid var(--line);transition:border-color .3s,background .3s,transform .3s var(--ease)}
.mod .ic{transition:.3s}
.mod b{display:block;font-size:15px}
.mod small{display:block;color:var(--muted);font-size:12.5px;line-height:1.3}
.mod .pr{margin-left:auto;font-weight:800;color:var(--p);white-space:nowrap;font-size:14.5px}
.mod[aria-pressed="true"]{border-color:var(--p);background:var(--glow)}
.mod[aria-pressed="true"] .ic{background:var(--p);color:#fff}
.mod:active{transform:scale(.98)}
.cal{margin-top:20px}
.cal-h{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}
.cal-h b{font-family:var(--serif);font-weight:500;font-size:20px}
.cal-h .circ{width:38px;height:38px}
.cal-h .circ[disabled]{opacity:.3}
.dows,.days{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center}
.dows span{font-size:11px;font-weight:800;color:var(--muted);padding:4px 0}
.day{aspect-ratio:1;border-radius:14px;font-weight:700;font-size:14.5px;position:relative;opacity:0;transform:scale(.6);transition:transform .45s var(--ease),opacity .45s,background .25s,color .25s;font-variant-numeric:tabular-nums}
.days.show .day{opacity:1;transform:none}
.day:disabled{color:#b9c2ba;cursor:default}
.day.av::after{content:"";position:absolute;left:50%;bottom:5px;width:4px;height:4px;margin-left:-2px;border-radius:50%;background:var(--p)}
.day.av:not(.sel):hover{background:var(--glow)}
.day.sel{background:var(--p);color:#fff}
.day.sel::after{background:#fff}
.day.today{box-shadow:inset 0 0 0 1.5px var(--pale)}
.slots{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:6px}
@media(max-width:380px){.slots{grid-template-columns:repeat(3,1fr)}}
.slot{height:44px;border-radius:12px;border:1.5px solid var(--line);font-weight:800;font-size:14px;font-variant-numeric:tabular-nums;opacity:0;transform:translateY(8px);transition:opacity .4s var(--ease),transform .4s var(--ease),background .25s,border-color .25s,color .25s}
.slot.in{opacity:1;transform:none}
.slot:disabled{text-decoration:line-through;color:#b9c2ba;background:#f6f7f4}
.slot.sel{background:var(--p);border-color:var(--p);color:#fff}
.reveal-h{display:grid;grid-template-rows:0fr;transition:grid-template-rows .55s var(--ease)}
.reveal-h.open{grid-template-rows:1fr}
.reveal-h>div{overflow:hidden}
.reveal-h>div>div{padding-top:20px}
.fld{position:relative;margin-bottom:12px}
.fld input,.fld textarea{width:100%;font:inherit;font-size:16px;padding:22px 14px 8px;border-radius:14px;border:1.5px solid var(--line);background:color-mix(in srgb,var(--glow) 30%,#fff);color:var(--ink);outline:none;transition:border-color .3s,box-shadow .3s}
.fld textarea{min-height:84px;resize:vertical}
.fld label{position:absolute;left:15px;top:15px;font-size:15px;color:var(--muted);pointer-events:none;transition:.25s var(--ease)}
.fld input:focus,.fld textarea:focus{border-color:var(--p);box-shadow:0 0 0 4px color-mix(in srgb,var(--p) 12%,transparent)}
.fld input:focus+label,.fld input:not(:placeholder-shown)+label,.fld textarea:focus+label,.fld textarea:not(:placeholder-shown)+label{top:6px;font-size:11.5px;font-weight:800;color:var(--p)}
.sum{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:16px;background:var(--glow);margin-bottom:14px;font-size:14px}
.sum b{font-size:15px}
.confirm{width:100%;height:54px;font-size:16px}
.confirm .spin{width:20px;height:20px;border-radius:50%;border:2.5px solid #ffffff55;border-top-color:#fff;animation:sp .7s linear infinite;display:none}
.confirm.load .spin{display:block}.confirm.load .t{display:none}
@keyframes sp{to{transform:rotate(360deg)}}
.demo-note{font-size:12px;color:var(--muted);text-align:center;margin-top:10px}
.done{position:absolute;inset:0;background:#fff;display:grid;place-items:center;text-align:center;padding:24px;opacity:0;pointer-events:none;transition:opacity .5s}
.done.show{opacity:1;pointer-events:auto}
.done svg.ok{width:96px;height:96px;margin:0 auto 14px}
.done .c1{fill:none;stroke:var(--pale);stroke-width:3}
.done .c2{fill:none;stroke:var(--p);stroke-width:3;stroke-dasharray:283;stroke-dashoffset:283;transform:rotate(-90deg);transform-origin:center}
.done .ck{fill:none;stroke:var(--p);stroke-width:4;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:60;stroke-dashoffset:60}
.done.show .c2{animation:draw .8s var(--ease2) .2s forwards}
.done.show .ck{animation:draw .5s var(--ease) .85s forwards}
.done h3{font-family:var(--serif);font-weight:500;font-size:28px;margin-bottom:6px}
.done p{color:var(--muted);max-width:24em;margin:0 auto 18px}
.leafs{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.leafs i{position:absolute;top:-20px;width:12px;height:18px;border-radius:0 100% 0 100%;background:var(--lt);animation:fall linear forwards}
@keyframes fall{to{transform:translate(var(--dx),110vh) rotate(var(--r))}}

/* ===== rodapé ===== */
.pp footer{background:var(--dk);color:var(--onDk);padding:70px 0 calc(100px + env(safe-area-inset-bottom));overflow:hidden}
.giant{font-family:var(--serif);font-weight:400;font-size:clamp(48px,13.5vw,180px);line-height:.9;letter-spacing:-.04em;white-space:nowrap;color:transparent;-webkit-text-stroke:1px color-mix(in srgb,var(--lt) 50%,transparent);margin-bottom:40px}
.giant span{display:inline-block;transform:translateY(60%);opacity:0;transition:transform 1s var(--ease),opacity 1s}
.giant.on span{transform:none;opacity:1}
.ft-g{display:grid;gap:26px}
@media(min-width:800px){.ft-g{grid-template-columns:repeat(3,1fr)}}
.ft-g h4{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--lt);margin-bottom:10px}
.ft-g p,.ft-g a{color:#ffffffaa;font-size:14.5px;display:flex;align-items:center;gap:8px;margin-bottom:6px}
.ft-g svg{width:15px;height:15px;flex:none}
.made{margin-top:40px;padding-top:20px;border-top:1px solid #ffffff1a;display:flex;flex-wrap:wrap;gap:8px 18px;justify-content:space-between;font-size:12.5px;color:#ffffff66}

/* ===== WhatsApp flutuante ===== */
.wpp{position:fixed;right:16px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:150;display:flex;align-items:center;gap:0;height:56px;border-radius:999px;background:#25D366;color:#fff;box-shadow:0 14px 30px -10px rgba(37,211,102,.7);transform:translateY(120px);transition:transform .7s var(--ease),gap .5s var(--ease),padding .5s var(--ease);padding:0 15px}
.wpp.show{transform:none}
.wpp svg{width:26px;height:26px;flex:none}
.wpp span{max-width:0;overflow:hidden;white-space:nowrap;font-weight:800;font-size:14px;transition:max-width .6s var(--ease)}
.wpp.open{gap:8px;padding:0 20px 0 15px}
.wpp.open span{max-width:200px}
.wpp::before{content:"";position:absolute;inset:0;border-radius:inherit;border:2px solid #25D366;animation:ring 2.4s ease-out infinite}


@keyframes ppfill{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes ppslot{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
#toast{position:fixed;left:50%;bottom:calc(86px + env(safe-area-inset-bottom));transform:translate(-50%,20px);background:var(--ink);color:#fff;font-size:13.5px;font-weight:700;padding:10px 16px;border-radius:999px;opacity:0;transition:.4s var(--ease);z-index:700;pointer-events:none;max-width:calc(100% - 32px);text-align:center}
#toast.show{opacity:1;transform:translate(-50%,0)}

/* ===== prato colorido (Nutrição) ===== */
.plate-s{background:var(--cream)}
.plate{position:relative;width:min(78vw,340px);aspect-ratio:1;margin:0 auto}
.plate svg{position:relative;width:100%;height:100%;overflow:visible}
.plate .halo{position:absolute;inset:-6%;border-radius:50%;background:radial-gradient(circle,color-mix(in srgb,var(--lt) 55%,transparent),transparent 68%);opacity:0;transform:scale(.8);transition:opacity 1s,transform 1.2s var(--ease)}
.plate.full .halo{opacity:1;transform:scale(1.05)}
.plate .rim{fill:#fff;filter:drop-shadow(0 26px 30px color-mix(in srgb,var(--dk) 22%,transparent))}
.plate .rim2{fill:none;stroke:var(--pale);stroke-width:1.4}
.plate .ghost{fill:color-mix(in srgb,var(--glow) 60%,#fff);stroke:var(--line);stroke-width:1.2;stroke-dasharray:3 4}
.plate .wd{transform-box:view-box;transform-origin:100px 100px;transform:scale(0) rotate(-20deg);transition:transform .75s cubic-bezier(.34,1.56,.64,1);stroke:#fff;stroke-width:2.5;stroke-linejoin:round}
.plate .wd.on{transform:none}
.plate .wds{transform-box:view-box;transform-origin:100px 100px}
.plate.full .wds{animation:plspin 22s linear .8s infinite}
@keyframes plspin{to{transform:rotate(360deg)}}
.plate:not(.started) svg{animation:plidle 4.5s ease-in-out infinite}
@keyframes plidle{0%,100%{transform:scale(.97)}50%{transform:scale(1)}}
.plate .hub{fill:#fff;filter:drop-shadow(0 4px 8px color-mix(in srgb,var(--dk) 18%,transparent))}
.plate .hub-n{font-family:var(--serif);font-size:17px;fill:var(--ink)}
.plate .hub-s{font-size:7.5px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;fill:var(--muted)}
.pl-chips{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:22px}
.pl-chip{display:inline-flex;align-items:center;gap:8px;height:40px;padding:0 14px;border-radius:999px;border:1.5px solid var(--line);background:#fff;font-weight:800;font-size:13.5px;transition:transform .3s var(--ease),border-color .3s,background .3s}
.pl-chip i{width:12px;height:12px;border-radius:50%;background:var(--c);box-shadow:0 0 0 3px color-mix(in srgb,var(--c) 20%,transparent)}
.pl-chip[aria-pressed="true"]{border-color:var(--c);background:color-mix(in srgb,var(--c) 12%,#fff)}
.pl-chip:active{transform:scale(.94)}
.pl-msg{min-height:3.2em;text-align:center;color:var(--muted);font-size:14.5px;max-width:26em;margin:14px auto 0;animation:ppfade .5s ease}
@keyframes ppfade{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.pl-reset{display:block;margin:2px auto 0;font-size:12.5px;font-weight:800;color:var(--p);text-decoration:underline;text-underline-offset:3px}

/* ===== acabamento de Nutrição: topo claro, foto orgânica, cartões claros ===== */
.v-nutri #intro{background:var(--glow)}
.v-nutri #intro .ring{stroke:var(--p)}
.v-nutri #intro .leaf{fill:var(--p)}
.v-nutri #intro .ini{fill:var(--dk)}
.v-nutri #intro .nm{color:var(--ink)}
.v-nutri #intro .nm small{color:var(--p)}
.v-nutri #intro .skip{color:color-mix(in srgb,var(--ink) 45%,transparent)}
.v-nutri .nav{color:var(--ink)}
.v-nutri .hero{background:linear-gradient(180deg,var(--glow),var(--cream));color:var(--ink)}
.v-nutri .aurora{opacity:.5}
.v-nutri .aurora i:nth-child(1){background:var(--lt)}
.v-nutri .aurora i:nth-child(2){background:var(--pale)}
.v-nutri .aurora i:nth-child(3){background:color-mix(in srgb,var(--p) 30%,#fff)}
.v-nutri .grain{opacity:.035}
.v-nutri .chip{background:rgba(255,255,255,.75);border-color:var(--line);color:var(--ink)}
.v-nutri .prof{color:var(--p)}
.v-nutri .hl{color:color-mix(in srgb,var(--dk) 80%,var(--p))}
.v-nutri .mark::after{background:color-mix(in srgb,var(--lt) 55%,transparent)}
.v-nutri .sub{color:var(--muted)}
.v-nutri .btn-l{background:#fff;color:var(--ink);border:1px solid var(--line)}
.v-nutri .arch{border-radius:48% 52% 46% 54% / 40% 42% 58% 60%;clip-path:circle(0% at 50% 62%);transition:clip-path 1.5s var(--ease2) .2s;animation:blob 16s ease-in-out infinite alternate;background:var(--pale)}
.v-nutri .hero.go .arch{clip-path:circle(80% at 50% 50%)}
.v-nutri .arch::after{background:linear-gradient(0deg,color-mix(in srgb,var(--p) 22%,transparent),transparent 38%)}
@keyframes blob{50%{border-radius:56% 44% 52% 48% / 46% 50% 50% 54%}100%{border-radius:44% 56% 42% 58% / 50% 38% 62% 50%}}
.v-nutri .orbit{border-radius:50%;inset:-16px -8px;border:1.5px dashed color-mix(in srgb,var(--p) 40%,transparent)}
.seeds i{position:absolute;border-radius:50%;opacity:0;transition:opacity 1s 1.5s;animation:bob 6s ease-in-out infinite}
.hero.go .seeds i{opacity:1}
.seeds i:nth-child(1){left:-8px;top:14%;width:16px;height:16px;background:var(--lt)}
.seeds i:nth-child(2){right:8%;top:-6px;width:10px;height:10px;background:var(--p);animation-duration:7s}
.seeds i:nth-child(3){right:-12px;bottom:34%;width:20px;height:20px;background:var(--pale);border:2px solid var(--lt);animation-duration:8s;animation-direction:reverse}
.seeds i:nth-child(4){left:14%;bottom:6%;width:9px;height:9px;background:var(--gold);animation-duration:5s}
.v-nutri .float{background:#fff;box-shadow:0 18px 40px -18px color-mix(in srgb,var(--dk) 40%,transparent)}
.v-nutri .cue span{border-color:color-mix(in srgb,var(--ink) 30%,transparent)}
.v-nutri .card{background:#fff;color:var(--ink);border:1px solid var(--line);box-shadow:0 -14px 30px -24px color-mix(in srgb,var(--dk) 45%,transparent)}
.v-nutri .card{filter:none!important}
.v-nutri .card:nth-child(even){background:var(--glow)}
.v-nutri .card .n{color:var(--p)}
.v-nutri .card .e{width:56px;height:56px;border-radius:18px;background:var(--glow);display:grid;place-items:center;font-size:28px}
.v-nutri .card:nth-child(even) .e{background:#fff}
.v-nutri .card p{color:var(--muted)}
.v-nutri .card .big{color:color-mix(in srgb,var(--p) 12%,transparent)}
.v-nutri .cta{background:linear-gradient(160deg,var(--p),var(--md))}
.v-nutri .cta .rings i{border-color:rgba(255,255,255,.22)}
.v-nutri .cta .btn-p{background:#fff;color:var(--dk)}
.v-nutri .cta .btn-p .arr{background:var(--p);color:#fff}
.v-nutri .leafs i{border-radius:50%;width:11px;height:11px}

/* ===== semana ativa (Personal) ===== */
.week-s{background:var(--cream)}
.wk{background:#fff;border:1px solid var(--line);border-radius:22px;padding:20px 18px 18px;box-shadow:0 30px 60px -40px color-mix(in srgb,var(--dk) 45%,transparent);max-width:460px;margin:0 auto}
.wk-top{display:flex;align-items:flex-end;justify-content:space-between;gap:12px}
.wk-n b{display:block;font-family:var(--sans);font-weight:800;font-size:54px;line-height:1;letter-spacing:-.04em;font-variant-numeric:tabular-nums;color:var(--ink);transition:color .4s}
.wk-n span{font-size:12px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}
.wk.hit .wk-n b{color:var(--p)}
.wk-meta{text-align:right;font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}
.wk-meta b{display:block;font-size:20px;letter-spacing:0;color:var(--ink)}
.wk-track{position:relative;height:10px;border-radius:5px;background:var(--pale);margin:16px 0 20px;overflow:visible}
.wk-track i{position:absolute;inset:0;border-radius:inherit;background:linear-gradient(90deg,var(--lt),var(--p));transform-origin:left;transition:transform .7s var(--ease)}
.wk-track .g{position:absolute;top:-5px;bottom:-5px;width:2px;margin-left:-1px;background:var(--ink);border-radius:1px}
.wk-days{display:grid;grid-template-columns:repeat(7,1fr);gap:6px}
.wk-d{display:flex;flex-direction:column;align-items:center;gap:6px}
.wk-d .bar{position:relative;width:100%;height:96px;border-radius:10px;background:color-mix(in srgb,var(--glow) 70%,#fff);border:1.5px dashed var(--line);overflow:hidden;transition:border-color .3s}
.wk-d .bar i{position:absolute;inset:0;border-radius:8px;background:linear-gradient(0deg,var(--p),var(--lt));transform-origin:bottom;transition:transform .6s cubic-bezier(.34,1.56,.64,1)}
.wk-d[aria-pressed="true"] .bar{border-style:solid;border-color:var(--p)}
.wk-d small{font-size:11.5px;font-weight:800;color:var(--muted)}
.wk-d[aria-pressed="true"] small{color:var(--ink)}
.wk-d:active .bar{transform:scale(.95)}
.wk-mins{display:flex;gap:6px;justify-content:center;margin-top:16px;flex-wrap:wrap}
.wk-m{height:38px;padding:0 14px;border-radius:10px;border:1.5px solid var(--line);font-weight:800;font-size:13.5px;transition:.25s}
.wk-m[aria-pressed="true"]{background:var(--ink);border-color:var(--ink);color:#fff}

/* ===== acabamento de Personal: títulos fortes, cortes retos, listras ===== */
.v-treino #intro .nm{font-family:var(--sans);font-weight:800;text-transform:uppercase;letter-spacing:.04em}
.v-treino .hero::before{content:"";position:absolute;inset:0;z-index:-1;background:repeating-linear-gradient(-55deg,transparent 0 22px,color-mix(in srgb,var(--p) 9%,transparent) 22px 24px)}
.v-treino .aurora{opacity:.35}
.v-treino .hero h1{font-family:var(--sans);font-weight:800;text-transform:uppercase;letter-spacing:-.03em;line-height:.92;font-size:clamp(46px,13vw,100px)}
.v-treino .hl{font-family:var(--sans);font-style:normal;font-weight:700;letter-spacing:-.01em}
.v-treino .mark::after{background:var(--p);opacity:.55;height:.3em}
.v-treino .arch{border-radius:0;clip-path:polygon(10% 0,10% 0,0 100%,0 100%);transition:clip-path 1.3s var(--ease2) .2s}
.v-treino .hero.go .arch{clip-path:polygon(10% 0,100% 0,90% 100%,0 100%)}
.v-treino .orbit{inset:0;border:0;border-radius:0;background:var(--p);clip-path:polygon(10% 0,100% 0,90% 100%,0 100%);transform:translate(16px,16px);opacity:0;transition:opacity .8s 1.2s,transform 1s var(--ease) 1.2s}
.v-treino .hero.go .orbit{opacity:.85;transform:translate(12px,12px)}
.v-treino .arch::after{background:linear-gradient(0deg,color-mix(in srgb,var(--dk) 50%,transparent),transparent 35%)}
.v-treino .float{border-radius:12px}
.v-treino h2.title{font-family:var(--sans);font-weight:800;letter-spacing:-.035em;line-height:1.02}
.v-treino h2.title em{font-style:normal}
.v-treino .marquee span{font-family:var(--sans);font-style:normal;font-weight:800;text-transform:uppercase;font-size:17px;letter-spacing:.02em}
.v-treino .marquee span::after{content:"/";color:#fff;opacity:.6}
.v-treino .quote p{font-family:var(--sans);font-weight:800;letter-spacing:-.035em}
.v-treino .quote p span.em{font-style:normal}
.v-treino .spec{border-radius:14px}
.v-treino .spec .e{border-radius:10px}
.v-treino .card{border-radius:16px;border-left:6px solid var(--p)}
.v-treino .card h3{font-family:var(--sans);font-weight:800;letter-spacing:-.02em}
.v-treino .card .n{font-family:var(--sans);font-style:normal;font-weight:800;letter-spacing:.08em}
.v-treino .card .big{font-family:var(--sans);font-weight:800}
.v-treino .cta{background:var(--dk)}
.v-treino .cta::before{content:"";position:absolute;inset:0;z-index:-1;background:repeating-linear-gradient(-55deg,transparent 0 26px,color-mix(in srgb,var(--p) 14%,transparent) 26px 30px)}
.v-treino .cta p.q{font-family:var(--sans);font-style:normal;font-weight:800;letter-spacing:-.03em}
.v-treino .st-text{font-family:var(--sans);font-style:normal;font-weight:600}
.v-treino .giant{font-family:var(--sans);font-weight:800;text-transform:uppercase}
.v-treino .done h3,.v-treino .cal-h b{font-family:var(--sans);font-weight:800}
.v-treino .leafs i{border-radius:2px;width:6px;height:16px}
.v-treino .bk,.v-treino .story{border-radius:20px}

/* ===== base clara de Fisioterapia (mesma da Nutrição) ===== */
.v-fisio #flyer .ring{stroke:var(--p)}.v-fisio #flyer .leaf{fill:var(--p)}.v-fisio #flyer .ini{fill:var(--dk)}
.v-fisio #intro{background:var(--glow)}
.v-fisio #intro .ring{stroke:var(--p)}
.v-fisio #intro .leaf{fill:var(--p)}
.v-fisio #intro .ini{fill:var(--dk)}
.v-fisio #intro .nm{color:var(--ink)}
.v-fisio #intro .nm small{color:var(--p)}
.v-fisio #intro .skip{color:color-mix(in srgb,var(--ink) 45%,transparent)}
.v-fisio .nav{color:var(--ink)}
.v-fisio .hero{background:linear-gradient(180deg,var(--glow),var(--cream));color:var(--ink)}
.v-fisio .aurora{opacity:.5}
.v-fisio .grain{opacity:.035}
.v-fisio .chip{background:rgba(255,255,255,.75);border-color:var(--line);color:var(--ink)}
.v-fisio .prof{color:var(--p)}
.v-fisio .hl{color:color-mix(in srgb,var(--dk) 80%,var(--p))}
.v-fisio .mark::after{background:color-mix(in srgb,var(--lt) 55%,transparent)}
.v-fisio .sub{color:var(--muted)}
.v-fisio .btn-l{background:#fff;color:var(--ink);border:1px solid var(--line)}
.v-fisio .float{background:#fff;box-shadow:0 18px 40px -18px color-mix(in srgb,var(--dk) 40%,transparent)}
.v-fisio .cue span{border-color:color-mix(in srgb,var(--ink) 30%,transparent)}
.v-fisio .card{background:#fff;color:var(--ink);border:1px solid var(--line);box-shadow:0 -14px 30px -24px color-mix(in srgb,var(--dk) 45%,transparent)}
.v-fisio .card{filter:none!important}
.v-fisio .card:nth-child(even){background:var(--glow)}
.v-fisio .card .n{color:var(--p)}
.v-fisio .card .e{width:56px;height:56px;border-radius:18px;background:var(--glow);display:grid;place-items:center;font-size:28px}
.v-fisio .card:nth-child(even) .e{background:#fff}
.v-fisio .card p{color:var(--muted)}
.v-fisio .card .big{color:color-mix(in srgb,var(--p) 12%,transparent)}
.v-fisio .cta{background:linear-gradient(160deg,var(--p),var(--md))}
.v-fisio .cta .rings i{border-color:rgba(255,255,255,.22)}
.v-fisio .cta .btn-p{background:#fff;color:var(--dk)}
.v-fisio .cta .btn-p .arr{background:var(--p);color:#fff}

/* ===== seção "Onde você sente?" (Fisioterapia) ===== */
.pain-s{background:var(--cream)}
.pn{display:grid;grid-template-columns:minmax(0,170px) minmax(0,1fr);gap:16px;align-items:center;background:#fff;border:1px solid var(--line);border-radius:24px;padding:18px 16px;box-shadow:0 30px 60px -40px color-mix(in srgb,var(--dk) 45%,transparent);max-width:520px;margin:0 auto}
.pn-body{width:100%;height:auto;display:block;overflow:visible}
.pn-body .sil>*{fill:color-mix(in srgb,var(--pale) 55%,#fff);stroke:color-mix(in srgb,var(--p) 30%,transparent);stroke-width:1.2}
.pn .spot{cursor:pointer;-webkit-tap-highlight-color:transparent}
.pn .spot .hit{fill:transparent}
.pn .spot .ring{fill:none;stroke:var(--p);stroke-width:1.4;opacity:.35;transform-box:fill-box;transform-origin:center;transition:opacity .3s}
.pn .spot .dot{fill:#fff;stroke:var(--p);stroke-width:1.6;transform-box:fill-box;transform-origin:center;transition:transform .45s cubic-bezier(.34,1.56,.64,1),fill .3s}
.pn:not(.started) .spot .ring{animation:pnpulse 2.4s ease-in-out infinite}
.pn .spot.on .dot{fill:var(--p);transform:scale(1.35)}
.pn .spot.on .ring{opacity:1;animation:pnpulse 1.8s ease-in-out infinite}
@keyframes pnpulse{0%,100%{transform:scale(.8);opacity:.25}50%{transform:scale(1.35);opacity:.7}}
.pn-chips{display:flex;flex-wrap:wrap;gap:6px}
.pn-chip{height:34px;padding:0 12px;border-radius:999px;border:1.5px solid var(--line);background:#fff;font-weight:800;font-size:12.5px;transition:.25s}
.pn-chip[aria-pressed="true"]{background:var(--p);border-color:var(--p);color:#fff}
.pn-chip:active,.pn-l:active{transform:scale(.94)}
.pn-q{margin:16px 0 8px;font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}
.pn-lv{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.pn-l{height:40px;border-radius:12px;border:1.5px solid var(--line);font-weight:800;font-size:12.5px;transition:.25s;background:#fff}
.pn-l[aria-pressed="true"]{color:#fff;border-color:transparent}
.pn-leve[aria-pressed="true"]{background:var(--lt)}
.pn-media[aria-pressed="true"]{background:var(--p)}
.pn-forte[aria-pressed="true"]{background:var(--dk)}
.pn-go{display:flex;margin:6px auto 0}
@media (max-width:420px){.pn{grid-template-columns:minmax(0,130px) minmax(0,1fr);gap:12px;padding:16px 12px}.pn-chip{height:32px;padding:0 10px;font-size:12px}}

/* ===== acabamento de Fisioterapia: claro, ripado de madeira, coluna alinhada ===== */
.v-fisio .hero::before{content:"";position:absolute;top:0;bottom:0;right:0;width:46%;z-index:-1;background:repeating-linear-gradient(90deg,transparent 0 14px,color-mix(in srgb,var(--p) 7%,transparent) 14px 16px);-webkit-mask:linear-gradient(90deg,transparent,#000 40%);mask:linear-gradient(90deg,transparent,#000 40%)}
.v-fisio .aurora{opacity:.4}
.v-fisio .aurora i:nth-child(1){background:var(--pale)}
.v-fisio .aurora i:nth-child(2){background:var(--glow)}
.v-fisio .aurora i:nth-child(3){background:color-mix(in srgb,var(--lt) 45%,#fff)}
.v-fisio .hero h1{color:var(--dk)}
.v-fisio .arch{border-radius:999px 999px 999px 999px / 46% 46% 30% 30%;clip-path:inset(0 100% 0 0 round 999px);transition:clip-path 1.5s var(--ease2) .2s;background:var(--pale)}
.v-fisio .hero.go .arch{clip-path:inset(0 0 0 0 round 0)}
.v-fisio .arch::after{background:linear-gradient(0deg,color-mix(in srgb,var(--p) 26%,transparent),transparent 36%)}
.v-fisio .orbit{inset:0;border:0;border-radius:999px 999px 999px 999px / 46% 46% 30% 30%;background:var(--pale);transform:translate(0,0);opacity:0;transition:opacity .8s 1.1s,transform 1.1s var(--ease) 1.1s}
.v-fisio .hero.go .orbit{opacity:1;transform:translate(14px,12px)}
.spine{position:absolute;left:-20px;top:16%;bottom:22%;display:flex;flex-direction:column;justify-content:space-between;align-items:center;z-index:2;pointer-events:none}
.spine i{display:block;width:16px;height:9px;border-radius:5px;background:var(--p);opacity:0;transform:translateX(-14px) rotate(-12deg);transition:opacity .5s ease,transform .7s cubic-bezier(.34,1.56,.64,1)}
.spine i:nth-child(odd){width:13px;background:var(--lt)}
.hero.go .spine i{opacity:.9;transform:none}
.v-fisio .float{border-radius:999px;padding:9px 16px 9px 10px}
.v-fisio .float .ic{border-radius:50%}
.v-fisio .marquee{background:var(--dk);color:var(--pale);transform:none;margin:0}
.v-fisio .marquee span::after{content:"•";color:var(--lt);font-style:normal}
.v-fisio .spec{border-radius:24px}
.v-fisio .spec .e{border-radius:50%}
.v-fisio .card{border-top:5px solid var(--p)}
.v-fisio .card:nth-child(even){border-top-color:var(--lt)}
.v-fisio .leafs i{border-radius:4px;width:12px;height:7px}


/* ===== seção "Como a fala cresce" (Fonoaudiologia) ===== */
.talk-s{background:var(--cream)}
.tk{background:#fff;border:1px solid var(--line);border-radius:26px;padding:18px 16px 20px;box-shadow:0 30px 60px -40px color-mix(in srgb,var(--dk) 45%,transparent);max-width:500px;margin:0 auto}
.tk-ages{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;background:var(--glow);padding:5px;border-radius:999px}
.tk-age{height:38px;border-radius:999px;font-weight:800;font-size:12.5px;color:var(--muted);transition:background .3s,color .3s,transform .3s var(--ease)}
.tk-age[aria-selected="true"]{background:var(--p);color:#fff;box-shadow:0 8px 18px -10px var(--p)}
.tk-age:active{transform:scale(.94)}
.tk-stage{display:flex;align-items:flex-end;gap:12px;min-height:118px;padding:22px 4px 6px}
.tk-kid{flex:none;position:relative;width:58px;height:58px;border-radius:50%;background:var(--pale);display:flex;align-items:center;justify-content:center;gap:5px}
.tk-kid i{width:7px;height:7px;border-radius:50%;background:var(--p);animation:tkdot 1.2s ease-in-out infinite}
.tk-kid i:nth-child(2){animation-delay:.15s}.tk-kid i:nth-child(3){animation-delay:.3s}
@keyframes tkdot{0%,100%{transform:translateY(0);opacity:.5}50%{transform:translateY(-5px);opacity:1}}
.tk-bubble{position:relative;flex:1;background:var(--p);color:#fff;font-family:var(--serif);font-size:clamp(20px,6vw,28px);line-height:1.2;padding:14px 18px;border-radius:22px 22px 22px 6px;animation:tkpop .55s cubic-bezier(.34,1.56,.64,1)}
@keyframes tkpop{from{opacity:0;transform:scale(.6) translateY(10px);transform-origin:0 100%}to{opacity:1;transform:none}}
.tk-list{list-style:none;display:flex;flex-direction:column;gap:8px;margin-top:14px}
.tk-list li{display:flex;align-items:flex-start;gap:10px;font-size:14.5px;color:var(--ink);opacity:0;animation:tkin .5s var(--ease) forwards}
@keyframes tkin{from{opacity:0;transform:translateX(-10px)}to{opacity:1;transform:none}}
.tk-ok{flex:none;width:22px;height:22px;border-radius:50%;background:var(--glow);color:var(--p);display:grid;place-items:center;margin-top:1px}
.tk-ok svg{width:13px;height:13px}

/* ===== acabamento de Fonoaudiologia: claro, balão de fala, ondas de som ===== */
.v-fala #flyer .ring{stroke:var(--p)}.v-fala #flyer .leaf{fill:var(--p)}.v-fala #flyer .ini{fill:var(--dk)}
.v-fala #intro{background:var(--glow)}
.v-fala #intro .ring{stroke:var(--p)}
.v-fala #intro .leaf{fill:var(--p)}
.v-fala #intro .ini{fill:var(--dk)}
.v-fala #intro .nm{color:var(--ink)}
.v-fala #intro .nm small{color:var(--p)}
.v-fala #intro .skip{color:color-mix(in srgb,var(--ink) 45%,transparent)}
.v-fala .nav{color:var(--ink)}
.v-fala .hero{background:linear-gradient(180deg,var(--glow),var(--cream));color:var(--ink)}
.v-fala .aurora{opacity:.5}
.v-fala .grain{opacity:.035}
.v-fala .chip{background:rgba(255,255,255,.75);border-color:var(--line);color:var(--ink)}
.v-fala .prof{color:var(--p)}
.v-fala .hl{color:color-mix(in srgb,var(--dk) 80%,var(--p))}
.v-fala .mark::after{background:color-mix(in srgb,var(--lt) 55%,transparent)}
.v-fala .sub{color:var(--muted)}
.v-fala .btn-l{background:#fff;color:var(--ink);border:1px solid var(--line)}
.v-fala .float{background:#fff;box-shadow:0 18px 40px -18px color-mix(in srgb,var(--dk) 40%,transparent)}
.v-fala .cue span{border-color:color-mix(in srgb,var(--ink) 30%,transparent)}
.v-fala .card{background:#fff;color:var(--ink);border:1px solid var(--line);box-shadow:0 -14px 30px -24px color-mix(in srgb,var(--dk) 45%,transparent)}
.v-fala .card{filter:none!important}
.v-fala .card:nth-child(even){background:var(--glow)}
.v-fala .card .n{color:var(--p)}
.v-fala .card .e{width:56px;height:56px;border-radius:18px;background:var(--glow);display:grid;place-items:center;font-size:28px}
.v-fala .card:nth-child(even) .e{background:#fff}
.v-fala .card p{color:var(--muted)}
.v-fala .card .big{color:color-mix(in srgb,var(--p) 12%,transparent)}
.v-fala .cta{background:linear-gradient(160deg,var(--p),var(--md))}
.v-fala .cta .rings i{border-color:rgba(255,255,255,.22)}
.v-fala .cta .btn-p{background:#fff;color:var(--dk)}
.v-fala .cta .btn-p .arr{background:var(--p);color:#fff}
.v-fala .hero::before{content:"";position:absolute;right:-30%;top:18%;width:120%;aspect-ratio:1;z-index:-1;border-radius:50%;background:repeating-radial-gradient(circle,transparent 0 34px,color-mix(in srgb,var(--p) 9%,transparent) 34px 36px);-webkit-mask:radial-gradient(circle,#000 30%,transparent 70%);mask:radial-gradient(circle,#000 30%,transparent 70%)}
.v-fala .aurora{opacity:.35}
.v-fala .aurora i:nth-child(1){background:var(--pale)}
.v-fala .aurora i:nth-child(2){background:var(--glow)}
.v-fala .aurora i:nth-child(3){background:color-mix(in srgb,var(--lt) 45%,#fff)}
.v-fala .hero h1{color:var(--dk);font-family:var(--sans);font-weight:800;letter-spacing:-.035em}
.v-fala h2.title{font-family:var(--sans);font-weight:800;letter-spacing:-.03em}
.v-fala h2.title em{font-family:var(--serif)}
.v-fala .arch{border-radius:44px 44px 44px 12px;clip-path:inset(30% 30% 30% 30% round 44px);transition:clip-path 1.3s cubic-bezier(.34,1.3,.64,1) .2s;background:var(--pale)}
.v-fala .hero.go .arch{clip-path:inset(0 0 0 0 round 44px 44px 44px 12px)}
.v-fala .arch::after{background:linear-gradient(0deg,color-mix(in srgb,var(--p) 24%,transparent),transparent 36%)}
.v-fala .orbit{inset:-14px;border:0;border-radius:56px 56px 56px 18px;background:none;box-shadow:0 0 0 2px color-mix(in srgb,var(--p) 22%,transparent),0 0 0 16px color-mix(in srgb,var(--p) 6%,transparent)}
.v-fala .float{border-radius:20px 20px 20px 6px}
.v-fala .marquee{background:var(--p);transform:rotate(-1deg) scale(1.03)}
.v-fala .marquee span{font-family:var(--sans);font-style:normal;font-weight:800;font-size:17px}
.v-fala .marquee span::after{content:"•";opacity:.7}
.v-fala .card{border-radius:26px 26px 26px 8px}
.v-fala .spec{border-radius:22px 22px 22px 6px}
.v-fala .quote p{font-family:var(--sans);font-weight:800;letter-spacing:-.03em}

/* ===== Terapias Integrativas (zen): base clara em lavanda, foto em forma de seixo, ondas de respiração ===== */
.v-zen #flyer .ring{stroke:var(--p)}.v-zen #flyer .leaf{fill:var(--p)}.v-zen #flyer .ini{fill:var(--dk)}
.v-zen #intro{background:var(--glow)}
.v-zen #intro .ring{stroke:var(--p)}
.v-zen #intro .leaf{fill:var(--p)}
.v-zen #intro .ini{fill:var(--dk)}
.v-zen #intro .nm{color:var(--ink)}
.v-zen #intro .nm small{color:var(--p)}
.v-zen #intro .skip{color:color-mix(in srgb,var(--ink) 45%,transparent)}
.v-zen .nav{color:var(--ink)}
.v-zen .hero{background:linear-gradient(180deg,var(--glow),var(--cream));color:var(--ink)}
.v-zen .aurora{opacity:.5}
.v-zen .grain{opacity:.035}
.v-zen .chip{background:rgba(255,255,255,.75);border-color:var(--line);color:var(--ink)}
.v-zen .prof{color:var(--p)}
.v-zen .hl{color:color-mix(in srgb,var(--dk) 80%,var(--p))}
.v-zen .mark::after{background:color-mix(in srgb,var(--lt) 55%,transparent)}
.v-zen .sub{color:var(--muted)}
.v-zen .btn-l{background:#fff;color:var(--ink);border:1px solid var(--line)}
.v-zen .float{background:#fff;box-shadow:0 18px 40px -18px color-mix(in srgb,var(--dk) 40%,transparent)}
.v-zen .cue span{border-color:color-mix(in srgb,var(--ink) 30%,transparent)}
.v-zen .card{background:#fff;color:var(--ink);border:1px solid var(--line);box-shadow:0 -14px 30px -24px color-mix(in srgb,var(--dk) 45%,transparent)}
.v-zen .card{filter:none!important}
.v-zen .card:nth-child(even){background:var(--glow)}
.v-zen .card .n{color:var(--p)}
.v-zen .card .e{width:56px;height:56px;border-radius:18px;background:var(--glow);display:grid;place-items:center;font-size:28px}
.v-zen .card:nth-child(even) .e{background:#fff}
.v-zen .card p{color:var(--muted)}
.v-zen .card .big{color:color-mix(in srgb,var(--p) 12%,transparent)}
.v-zen .cta{background:linear-gradient(160deg,var(--p),var(--md))}
.v-zen .cta .rings i{border-color:rgba(255,255,255,.22)}
.v-zen .cta .btn-p{background:#fff;color:var(--dk)}
.v-zen .cta .btn-p .arr{background:var(--p);color:#fff}
.v-zen .hero::before{content:"";position:absolute;right:-28%;top:20%;width:110%;aspect-ratio:1;z-index:-1;border-radius:50%;background:radial-gradient(circle,color-mix(in srgb,var(--lt) 30%,transparent) 0 18%,transparent 19% 28%,color-mix(in srgb,var(--lt) 20%,transparent) 29% 30%,transparent 31% 42%,color-mix(in srgb,var(--lt) 14%,transparent) 43% 44%,transparent 45%);animation:znbreath 9s ease-in-out infinite}
.v-zen .aurora{opacity:.4}
.v-zen .aurora i:nth-child(1){background:var(--pale)}
.v-zen .aurora i:nth-child(2){background:var(--glow)}
.v-zen .aurora i:nth-child(3){background:color-mix(in srgb,var(--lt) 40%,#fff)}
.v-zen .hero h1{color:var(--dk);font-family:var(--serif);font-weight:500;letter-spacing:-.02em}
.v-zen h2.title{font-family:var(--serif);font-weight:500}
.v-zen .arch{border-radius:48% 52% 46% 54% / 40% 42% 58% 60%;clip-path:circle(0% at 50% 55%);transition:clip-path 1.6s cubic-bezier(.22,1,.36,1) .2s;background:var(--pale)}
.v-zen .hero.go .arch{clip-path:circle(75% at 50% 55%)}
.v-zen .arch::after{background:linear-gradient(0deg,color-mix(in srgb,var(--p) 22%,transparent),transparent 38%)}
.v-zen .orbit{inset:-16px;border:0;border-radius:48% 52% 46% 54% / 40% 42% 58% 60%;background:none;box-shadow:0 0 0 1.5px color-mix(in srgb,var(--p) 25%,transparent),0 0 0 18px color-mix(in srgb,var(--p) 6%,transparent);animation:znbreath 9s ease-in-out infinite}
.v-zen .float{border-radius:999px}
.v-zen .marquee{background:var(--dk);transform:rotate(-.6deg) scale(1.03)}
.v-zen .marquee span{font-family:var(--serif);font-style:italic;font-weight:500}
.v-zen .marquee span::after{content:"✦";font-style:normal;font-size:.7em;opacity:.6}
.v-zen .card{border-radius:30px}
.v-zen .spec{border-radius:24px}
.v-zen .quote p{font-family:var(--serif);font-weight:500;font-style:italic}
@keyframes znbreath{0%,100%{transform:scale(.96);opacity:.85}50%{transform:scale(1.04);opacity:1}}

/* seção "Como é cada prática" */
.zen-s{background:var(--cream)}
.zn{max-width:520px;margin:0 auto}
.zn-tabs{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-bottom:16px}
.zn-tab{height:40px;padding:0 18px;border-radius:999px;border:1px solid var(--line);background:#fff;color:var(--muted);font-weight:700;font-size:14px;transition:background .35s,color .35s,border-color .35s,transform .3s var(--ease)}
.zn-tab[aria-selected="true"]{background:var(--p);border-color:var(--p);color:#fff;box-shadow:0 10px 22px -12px var(--p)}
.zn-tab:active{transform:scale(.95)}
.zn-card{position:relative;overflow:hidden;background:#fff;border:1px solid var(--line);border-radius:30px;padding:24px 22px 22px;box-shadow:0 30px 60px -40px color-mix(in srgb,var(--dk) 45%,transparent);animation:znin .6s var(--ease)}
.zn-orb{position:absolute;right:-40px;top:-40px;width:150px;height:150px;pointer-events:none}
.zn-orb i{position:absolute;inset:0;border-radius:50%;border:1.5px solid color-mix(in srgb,var(--p) 22%,transparent);animation:znripple 6s ease-out infinite}
.zn-orb i:nth-child(2){animation-delay:2s}.zn-orb i:nth-child(3){animation-delay:4s}
.zn-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px;position:relative}
.zn-head b{font-family:var(--serif);font-weight:500;font-size:clamp(24px,7vw,32px);color:var(--dk)}
.zn-min{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:700;color:var(--p);background:var(--glow);padding:6px 12px;border-radius:999px}
.zn-min svg{width:15px;height:15px}
.zn-what{font-size:15.5px;line-height:1.6;color:var(--ink);position:relative}
.zn-list{list-style:none;display:flex;flex-direction:column;gap:10px;margin-top:16px}
.zn-list li{background:var(--glow);border-radius:18px;padding:12px 14px;font-size:14.5px;line-height:1.5;color:var(--ink);opacity:0;animation:tkin .5s var(--ease) forwards}
.zn-k{display:block;font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--p);margin-bottom:4px}
@keyframes znin{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes znripple{0%{transform:scale(.3);opacity:.9}100%{transform:scale(1.25);opacity:0}}
@media(prefers-reduced-motion:reduce){.v-zen .hero::before,.v-zen .orbit,.zn-orb i{animation:none}}

/* ===== Terapia Ocupacional (ocupa): base clara, mostarda com azul-marinho, peças de encaixe ===== */
.v-ocupa #flyer .ring{stroke:var(--p)}.v-ocupa #flyer .leaf{fill:var(--p)}.v-ocupa #flyer .ini{fill:var(--dk)}
.v-ocupa #intro{background:var(--glow)}
.v-ocupa #intro .ring{stroke:var(--p)}
.v-ocupa #intro .leaf{fill:var(--p)}
.v-ocupa #intro .ini{fill:var(--dk)}
.v-ocupa #intro .nm{color:var(--ink)}
.v-ocupa #intro .nm small{color:var(--p)}
.v-ocupa #intro .skip{color:color-mix(in srgb,var(--ink) 45%,transparent)}
.v-ocupa .nav{color:var(--ink)}
.v-ocupa .hero{background:linear-gradient(180deg,var(--glow),var(--cream));color:var(--ink)}
.v-ocupa .aurora{opacity:.5}
.v-ocupa .grain{opacity:.035}
.v-ocupa .chip{background:rgba(255,255,255,.75);border-color:var(--line);color:var(--ink)}
.v-ocupa .prof{color:var(--p)}
.v-ocupa .hl{color:color-mix(in srgb,var(--dk) 80%,var(--p))}
.v-ocupa .mark::after{background:color-mix(in srgb,var(--lt) 55%,transparent)}
.v-ocupa .sub{color:var(--muted)}
.v-ocupa .btn-l{background:#fff;color:var(--ink);border:1px solid var(--line)}
.v-ocupa .float{background:#fff;box-shadow:0 18px 40px -18px color-mix(in srgb,var(--dk) 40%,transparent)}
.v-ocupa .cue span{border-color:color-mix(in srgb,var(--ink) 30%,transparent)}
.v-ocupa .card{background:#fff;color:var(--ink);border:1px solid var(--line);box-shadow:0 -14px 30px -24px color-mix(in srgb,var(--dk) 45%,transparent)}
.v-ocupa .card{filter:none!important}
.v-ocupa .card:nth-child(even){background:var(--glow)}
.v-ocupa .card .n{color:var(--p)}
.v-ocupa .card .e{width:56px;height:56px;border-radius:18px;background:var(--glow);display:grid;place-items:center;font-size:28px}
.v-ocupa .card:nth-child(even) .e{background:#fff}
.v-ocupa .card p{color:var(--muted)}
.v-ocupa .card .big{color:color-mix(in srgb,var(--p) 12%,transparent)}
.v-ocupa .cta{background:linear-gradient(160deg,var(--p),var(--md))}
.v-ocupa .cta .rings i{border-color:rgba(255,255,255,.22)}
.v-ocupa .cta .btn-p{background:#fff;color:var(--dk)}
.v-ocupa .cta .btn-p .arr{background:var(--p);color:#fff}
.v-ocupa .hero::before{content:"";position:absolute;right:-8%;top:16%;width:62%;aspect-ratio:1;z-index:-1;opacity:.5;background:radial-gradient(circle at 25% 25%,var(--pale) 0 22%,transparent 23%),radial-gradient(circle at 75% 30%,color-mix(in srgb,var(--md) 14%,transparent) 0 16%,transparent 17%),radial-gradient(circle at 40% 78%,color-mix(in srgb,var(--lt) 35%,transparent) 0 18%,transparent 19%);animation:ocfloat 12s ease-in-out infinite}
.v-ocupa .aurora{opacity:.35}
.v-ocupa .aurora i:nth-child(1){background:var(--pale)}
.v-ocupa .aurora i:nth-child(2){background:var(--glow)}
.v-ocupa .aurora i:nth-child(3){background:color-mix(in srgb,var(--md) 12%,#fff)}
.v-ocupa .hero h1{color:var(--dk);font-family:var(--sans);font-weight:800;letter-spacing:-.035em}
.v-ocupa h2.title{font-family:var(--sans);font-weight:800;letter-spacing:-.03em;color:var(--dk)}
.v-ocupa h2.title em{font-family:var(--serif);color:var(--p)}
.v-ocupa .prof{color:var(--md)}
.v-ocupa .btn-p{background:var(--dk)}
.v-ocupa .btn-p .arr{background:var(--lt);color:var(--dk)}
.v-ocupa .arch{border-radius:36px 110px 36px 36px;clip-path:inset(18% 18% 18% 18% round 36px);transition:clip-path 1.2s cubic-bezier(.34,1.3,.64,1) .2s;background:var(--pale)}
.v-ocupa .hero.go .arch{clip-path:inset(0 0 0 0 round 36px 110px 36px 36px)}
.v-ocupa .arch::after{background:linear-gradient(0deg,color-mix(in srgb,var(--dk) 26%,transparent),transparent 36%)}
.v-ocupa .orbit{inset:-12px;border:2px dashed color-mix(in srgb,var(--md) 30%,transparent);border-radius:44px 120px 44px 44px;background:none}
.v-ocupa .float{border-radius:18px}
.v-ocupa .float .ic{background:var(--dk);color:var(--lt)}
.v-ocupa .marquee{background:var(--dk);transform:rotate(-1deg) scale(1.03)}
.v-ocupa .marquee span{font-family:var(--sans);font-style:normal;font-weight:800;font-size:17px}
.v-ocupa .marquee span::after{content:"■";font-size:.55em;color:var(--lt);opacity:1}
.v-ocupa .card{border-radius:24px}
.v-ocupa .card:nth-child(even){background:color-mix(in srgb,var(--md) 6%,#fff)}
.v-ocupa .spec{border-radius:20px}
.v-ocupa .quote p{font-family:var(--sans);font-weight:800;letter-spacing:-.03em}
.v-ocupa .cta{background:linear-gradient(160deg,var(--dk),var(--md))}
.v-ocupa .cta .btn-p{background:var(--lt);color:var(--dk)}
.v-ocupa .cta .btn-p .arr{background:var(--dk);color:#fff}
@keyframes ocfloat{0%,100%{transform:translate(0,0) rotate(0)}50%{transform:translate(-10px,8px) rotate(6deg)}}

/* seção "Cada tarefa tem pequenos passos" */
.ocu-s{background:var(--cream)}
.oc{max-width:520px;margin:0 auto;background:#fff;border:1px solid var(--line);border-radius:28px;padding:18px 16px 20px;box-shadow:0 30px 60px -40px color-mix(in srgb,var(--dk) 45%,transparent)}
.oc-tabs{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding-bottom:2px;margin-bottom:16px}
.oc-tabs::-webkit-scrollbar{display:none}
.oc-tab{flex:none;height:38px;padding:0 14px;border-radius:12px;background:var(--glow);color:var(--muted);font-weight:800;font-size:13px;transition:background .3s,color .3s,transform .3s var(--ease)}
.oc-tab[aria-selected="true"]{background:var(--dk);color:#fff}
.oc-tab:active{transform:scale(.95)}
.oc-steps{list-style:none;position:relative;display:flex;flex-direction:column;gap:10px;padding-left:0}
.oc-steps::before{content:"";position:absolute;left:19px;top:18px;bottom:18px;width:2px;background:repeating-linear-gradient(180deg,var(--pale) 0 6px,transparent 6px 11px)}
.oc-steps li{position:relative;display:flex;align-items:center;gap:12px;padding:10px 12px 10px 0;font-size:15px;color:var(--muted);opacity:0;animation:tkin .5s var(--ease) forwards;transition:color .3s}
.oc-n{flex:none;position:relative;z-index:1;width:40px;height:40px;border-radius:12px;display:grid;place-items:center;font-weight:800;background:#fff;border:2px solid var(--pale);color:var(--muted);transition:background .35s,border-color .35s,color .35s,transform .45s cubic-bezier(.34,1.56,.64,1)}
.oc-n svg{width:18px;height:18px}
.oc-steps li.now{color:var(--ink);font-weight:700}
.oc-steps li.now .oc-n{border-color:var(--p);color:var(--p);transform:scale(1.08)}
.oc-steps li.done{color:var(--ink)}
.oc-steps li.done .oc-n{background:var(--p);border-color:var(--p);color:#fff}
.oc-next{display:block;width:100%;margin-top:14px;height:48px;border-radius:14px;background:var(--p);color:#fff;font-weight:800;font-size:15px;box-shadow:0 12px 24px -14px var(--p);transition:transform .25s var(--ease),filter .25s}
.oc-next:active{transform:scale(.97);filter:brightness(.95)}
.oc-look{margin-top:14px;background:var(--glow);border-radius:16px;padding:12px 14px;font-size:14px;line-height:1.5;color:var(--ink);animation:znin .5s var(--ease)}
@media(prefers-reduced-motion:reduce){.v-ocupa .hero::before{animation:none}}

/* ===== Medicina (clinica): branco com azul-cobalto, linhas limpas e o traço do batimento ===== */
.v-clinica #flyer .ring{stroke:var(--p)}.v-clinica #flyer .leaf{fill:var(--p)}.v-clinica #flyer .ini{fill:var(--dk)}
.v-clinica #intro{background:#fff}
.v-clinica #intro .ring{stroke:var(--p)}
.v-clinica #intro .leaf{fill:var(--p)}
.v-clinica #intro .ini{fill:var(--dk)}
.v-clinica #intro .nm{color:var(--ink)}
.v-clinica #intro .nm small{color:var(--p)}
.v-clinica #intro .skip{color:color-mix(in srgb,var(--ink) 45%,transparent)}
.v-clinica .nav{color:var(--ink)}
.v-clinica .hero{background:linear-gradient(180deg,#fff,var(--glow));color:var(--ink)}
.v-clinica .hero::before{content:"";position:absolute;inset:0;z-index:-1;opacity:.55;background-image:radial-gradient(circle,color-mix(in srgb,var(--p) 30%,transparent) 1.2px,transparent 1.4px);background-size:22px 22px;-webkit-mask-image:radial-gradient(ellipse 70% 60% at 70% 40%,#000,transparent 75%);mask-image:radial-gradient(ellipse 70% 60% at 70% 40%,#000,transparent 75%)}
.v-clinica .aurora{opacity:.3}
.v-clinica .aurora i:nth-child(1){background:var(--pale)}
.v-clinica .aurora i:nth-child(2){background:#fff}
.v-clinica .aurora i:nth-child(3){background:color-mix(in srgb,var(--p) 14%,#fff)}
.v-clinica .grain{opacity:.025}
.v-clinica .chip{background:#fff;border-color:var(--line);color:var(--ink)}
.v-clinica .prof{color:var(--p)}
.v-clinica .hero h1{color:var(--dk);font-family:var(--sans);font-weight:700;letter-spacing:-.04em}
.v-clinica .hl{color:var(--dk)}
.v-clinica .mark::after{background:color-mix(in srgb,var(--p) 16%,transparent)}
.v-clinica .sub{color:var(--muted)}
.v-clinica h2.title{font-family:var(--sans);font-weight:700;letter-spacing:-.035em;color:var(--dk)}
.v-clinica h2.title em{font-family:var(--serif);color:var(--p)}
.v-clinica .btn-p{background:var(--p)}
.v-clinica .btn-p .arr{background:#fff;color:var(--p)}
.v-clinica .btn-l{background:#fff;color:var(--ink);border:1px solid var(--line)}
.v-clinica .arch{border-radius:32px;clip-path:inset(0 50% 0 50% round 32px);transition:clip-path 1.3s var(--ease2) .2s;background:var(--pale)}
.v-clinica .hero.go .arch{clip-path:inset(0 0 0 0 round 32px)}
.v-clinica .arch::after{background:linear-gradient(0deg,color-mix(in srgb,var(--dk) 24%,transparent),transparent 34%)}
.v-clinica .orbit{inset:auto;left:16px;right:-16px;top:16px;bottom:-16px;border:none;border-radius:32px;background:var(--pale);z-index:-1}
.v-clinica .photo::before{content:"";position:absolute;z-index:2;top:-18px;right:-12px;width:46px;height:46px;border-radius:14px;background:var(--p) linear-gradient(#fff,#fff) center/22px 5px no-repeat;box-shadow:0 12px 26px -12px var(--p);opacity:0;transform:scale(.5) rotate(-20deg);transition:opacity .6s 1.2s,transform .8s cubic-bezier(.34,1.56,.64,1) 1.2s}
.v-clinica .photo::after{content:"";position:absolute;z-index:3;top:-18px;right:-12px;width:46px;height:46px;background:linear-gradient(#fff,#fff) center/5px 22px no-repeat;opacity:0;transform:scale(.5) rotate(-20deg);transition:opacity .6s 1.2s,transform .8s cubic-bezier(.34,1.56,.64,1) 1.2s}
.v-clinica .hero.go .photo::before,.v-clinica .hero.go .photo::after{opacity:1;transform:none}
.v-clinica .float{background:#fff;border-radius:16px;box-shadow:0 18px 40px -18px color-mix(in srgb,var(--dk) 40%,transparent)}
.v-clinica .float .ic{background:var(--glow);color:var(--p)}
.v-clinica .cue span{border-color:color-mix(in srgb,var(--ink) 30%,transparent)}
.v-clinica .marquee{background:var(--p)}
.v-clinica .marquee span{font-family:var(--sans);font-style:normal;font-weight:700;font-size:17px}
.v-clinica .marquee span::after{content:"+";font-size:1.1em;font-weight:800;color:#fff;opacity:.7}
.v-clinica .card{background:#fff;color:var(--ink);border:1px solid var(--line);border-radius:22px;box-shadow:0 -14px 30px -24px color-mix(in srgb,var(--dk) 45%,transparent);filter:none!important}
.v-clinica .card:nth-child(even){background:var(--glow)}
.v-clinica .card .n{color:var(--p)}
.v-clinica .card .e{width:56px;height:56px;border-radius:16px;background:var(--glow);display:grid;place-items:center;font-size:28px}
.v-clinica .card:nth-child(even) .e{background:#fff}
.v-clinica .card p{color:var(--muted)}
.v-clinica .card .big{color:color-mix(in srgb,var(--p) 10%,transparent)}
.v-clinica .spec{border-radius:18px}
.v-clinica .quote p{font-family:var(--sans);font-weight:700;letter-spacing:-.03em}
.v-clinica .cta{background:linear-gradient(160deg,var(--p),var(--dk))}
.v-clinica .cta .rings i{border-color:rgba(255,255,255,.2)}
.v-clinica .cta .btn-p{background:#fff;color:var(--dk)}
.v-clinica .cta .btn-p .arr{background:var(--p);color:#fff}

/* seção "Prepare a sua consulta" */
.med-s{background:var(--cream)}
.md{max-width:520px;margin:0 auto;background:#fff;border:1px solid var(--line);border-radius:28px;padding:18px 16px 20px;box-shadow:0 30px 60px -40px color-mix(in srgb,var(--dk) 45%,transparent)}
.md-tabs{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding-bottom:2px;margin-bottom:14px}
.md-tabs::-webkit-scrollbar{display:none}
.md-tab{flex:none;height:38px;padding:0 14px;border-radius:999px;background:var(--glow);color:var(--muted);font-weight:700;font-size:13px;transition:background .3s,color .3s,transform .3s var(--ease)}
.md-tab[aria-selected="true"]{background:var(--p);color:#fff}
.md-tab:active{transform:scale(.95)}
.md-pulse{height:48px;border-radius:14px;background:var(--glow);padding:0 6px;overflow:hidden}
.md-pulse svg{width:100%;height:100%;display:block}
.md-pulse path{fill:none;stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke}
.md-bg{stroke:color-mix(in srgb,var(--p) 18%,transparent)}
.md-fg{stroke:var(--p);stroke-dasharray:100;transition:stroke-dashoffset .7s var(--ease)}
.md-pulse.full .md-fg{animation:mdbeat 1.4s ease-in-out 2}
.md-count{margin:8px 2px 10px;font-size:13px;font-weight:700;color:var(--p)}
.md-list{list-style:none;display:flex;flex-direction:column;gap:8px;padding:0}
.md-list li{opacity:0;animation:tkin .5s var(--ease) forwards}
.md-list button{width:100%;display:flex;align-items:center;gap:12px;text-align:left;padding:11px 12px;border-radius:14px;border:1px solid var(--line);background:#fff;color:var(--ink);font-size:15px;line-height:1.35;transition:background .3s,border-color .3s,transform .25s var(--ease)}
.md-list button:active{transform:scale(.98)}
.md-list button.on{background:var(--glow);border-color:color-mix(in srgb,var(--p) 35%,transparent)}
.md-box{flex:none;width:26px;height:26px;border-radius:8px;border:2px solid var(--pale);display:grid;place-items:center;color:#fff;transition:background .3s,border-color .3s,transform .4s cubic-bezier(.34,1.56,.64,1)}
.md-box svg{width:15px;height:15px}
.md-list button.on .md-box{background:var(--p);border-color:var(--p);transform:scale(1.08)}
.md-list button.on span:last-child{text-decoration:line-through;text-decoration-color:color-mix(in srgb,var(--p) 45%,transparent)}
.md-look{margin-top:14px;background:var(--glow);border-radius:16px;padding:12px 14px;font-size:14px;line-height:1.5;color:var(--ink);animation:znin .5s var(--ease)}
@keyframes mdbeat{0%,100%{opacity:1}50%{opacity:.45}}
@media(prefers-reduced-motion:reduce){.md-fg{transition:none}.md-pulse.full .md-fg{animation:none}.v-clinica .photo::before,.v-clinica .photo::after{transition:none}}

/* ===== Odontologia (sorriso): branco com coral e grafite, foto com a curva de um sorriso ===== */
.v-sorriso #flyer .ring{stroke:var(--p)}.v-sorriso #flyer .leaf{fill:var(--p)}.v-sorriso #flyer .ini{fill:var(--dk)}
.v-sorriso #intro{background:var(--glow)}
.v-sorriso #intro .ring{stroke:var(--p)}
.v-sorriso #intro .leaf{fill:var(--p)}
.v-sorriso #intro .ini{fill:var(--dk)}
.v-sorriso #intro .nm{color:var(--ink)}
.v-sorriso #intro .nm small{color:var(--p)}
.v-sorriso #intro .skip{color:color-mix(in srgb,var(--ink) 45%,transparent)}
.v-sorriso .nav{color:var(--ink)}
.v-sorriso .hero{background:linear-gradient(180deg,var(--glow),#fff);color:var(--ink)}
.v-sorriso .hero::before{content:"";position:absolute;right:-20%;top:8%;width:80%;aspect-ratio:1;z-index:-1;border-radius:50%;background:radial-gradient(circle,color-mix(in srgb,var(--pale) 80%,transparent),transparent 65%);animation:srfloat 14s ease-in-out infinite}
.v-sorriso .aurora{opacity:.3}
.v-sorriso .aurora i:nth-child(1){background:var(--pale)}
.v-sorriso .aurora i:nth-child(2){background:#fff}
.v-sorriso .aurora i:nth-child(3){background:color-mix(in srgb,var(--md) 10%,#fff)}
.v-sorriso .grain{opacity:.025}
.v-sorriso .chip{background:#fff;border-color:var(--line);color:var(--ink)}
.v-sorriso .prof{color:var(--p)}
.v-sorriso .hero h1{color:var(--dk);font-family:var(--sans);font-weight:800;letter-spacing:-.04em}
.v-sorriso .hl{color:var(--dk)}
.v-sorriso .mark::after{background:color-mix(in srgb,var(--lt) 40%,transparent)}
.v-sorriso .sub{color:var(--muted)}
.v-sorriso h2.title{font-family:var(--sans);font-weight:800;letter-spacing:-.035em;color:var(--dk)}
.v-sorriso h2.title em{font-family:var(--serif);color:var(--p)}
.v-sorriso .btn-p{background:var(--p)}
.v-sorriso .btn-p .arr{background:#fff;color:var(--p)}
.v-sorriso .btn-l{background:#fff;color:var(--ink);border:1px solid var(--line)}
.v-sorriso .arch{border-radius:40px 40px 50% 50% / 40px 40px 24% 24%;clip-path:circle(0% at 50% 100%);transition:clip-path 1.4s var(--ease2) .2s;background:var(--pale)}
.v-sorriso .hero.go .arch{clip-path:circle(120% at 50% 100%)}
.v-sorriso .arch::after{background:linear-gradient(0deg,color-mix(in srgb,var(--dk) 22%,transparent),transparent 34%)}
.v-sorriso .orbit{inset:-12px;border:2px solid color-mix(in srgb,var(--p) 30%,transparent);border-radius:48px 48px 50% 50% / 48px 48px 25% 25%;background:none}
.v-sorriso .photo::before{content:"✦";position:absolute;z-index:2;top:-22px;right:-6px;font-size:40px;line-height:1;color:var(--p);opacity:0;transform:scale(.4) rotate(-40deg);transition:opacity .6s 1.2s,transform .9s cubic-bezier(.34,1.56,.64,1) 1.2s}
.v-sorriso .photo::after{content:"✦";position:absolute;z-index:2;top:20px;right:-24px;font-size:20px;line-height:1;color:var(--lt);opacity:0;transform:scale(.4);transition:opacity .6s 1.4s,transform .9s cubic-bezier(.34,1.56,.64,1) 1.4s}
.v-sorriso .hero.go .photo::before,.v-sorriso .hero.go .photo::after{opacity:1;transform:none}
.v-sorriso .float{background:#fff;border-radius:18px;box-shadow:0 18px 40px -18px color-mix(in srgb,var(--dk) 40%,transparent)}
.v-sorriso .float .ic{background:var(--p);color:#fff}
.v-sorriso .cue span{border-color:color-mix(in srgb,var(--ink) 30%,transparent)}
.v-sorriso .marquee{background:var(--dk)}
.v-sorriso .marquee span{font-family:var(--sans);font-style:normal;font-weight:800;font-size:17px}
.v-sorriso .marquee span::after{content:"✦";font-size:.8em;color:var(--lt);opacity:1}
.v-sorriso .card{background:#fff;color:var(--ink);border:1px solid var(--line);border-radius:26px;box-shadow:0 -14px 30px -24px color-mix(in srgb,var(--dk) 45%,transparent);filter:none!important}
.v-sorriso .card:nth-child(even){background:var(--glow)}
.v-sorriso .card .n{color:var(--p)}
.v-sorriso .card .e{width:56px;height:56px;border-radius:50%;background:var(--glow);display:grid;place-items:center;font-size:28px}
.v-sorriso .card:nth-child(even) .e{background:#fff}
.v-sorriso .card p{color:var(--muted)}
.v-sorriso .card .big{color:color-mix(in srgb,var(--p) 12%,transparent)}
.v-sorriso .spec{border-radius:22px}
.v-sorriso .quote p{font-family:var(--sans);font-weight:800;letter-spacing:-.03em}
.v-sorriso .cta{background:linear-gradient(160deg,var(--dk),var(--md))}
.v-sorriso .cta .rings i{border-color:rgba(255,255,255,.18)}
.v-sorriso .cta .btn-p{background:var(--p);color:#fff}
.v-sorriso .cta .btn-p .arr{background:#fff;color:var(--p)}
@keyframes srfloat{0%,100%{transform:translate(0,0) scale(1)}50%{transform:translate(-14px,10px) scale(1.06)}}

/* seção "Escove junto comigo" */
.sor-s{background:var(--cream)}
.sr{max-width:520px;margin:0 auto;background:#fff;border:1px solid var(--line);border-radius:28px;padding:20px 18px;box-shadow:0 30px 60px -40px color-mix(in srgb,var(--dk) 45%,transparent)}
.sr-top{display:flex;align-items:baseline;justify-content:space-between;gap:12px}
.sr-time{font-size:40px;font-weight:800;letter-spacing:-.04em;color:var(--dk);font-variant-numeric:tabular-nums}
.sr-part{font-size:14px;font-weight:700;color:var(--p);text-align:right}
.sr-bars{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:12px 0 6px}
.sr-bars i{height:8px;border-radius:99px;background:var(--glow);overflow:hidden}
.sr-bars b{display:block;height:100%;background:var(--p);transform-origin:left;transition:transform .25s linear}
.sr-mouth{display:block;width:100%;max-width:300px;height:auto;margin:4px auto 0}
.sr-mouth .tt{fill:#fff;stroke:var(--pale);stroke-width:2;transition:fill .4s,stroke .4s,transform .4s cubic-bezier(.34,1.56,.64,1);transform-box:fill-box;transform-origin:center}
.sr-mouth .tt.on{fill:var(--lt);stroke:var(--p);animation:srbrush .5s ease-in-out infinite alternate}
.sr-mouth .tt.ok{fill:var(--p);stroke:var(--p)}
.sr-mouth.done .tt{animation:srshine .6s ease-out}
.sr-btn{display:block;width:100%;margin-top:14px;height:50px;border-radius:999px;background:var(--p);color:#fff;font-weight:800;font-size:15px;box-shadow:0 12px 24px -14px var(--p);transition:transform .25s var(--ease),filter .25s}
.sr-btn:active{transform:scale(.97);filter:brightness(.95)}
.sr-tip{margin-top:14px;background:var(--glow);border-radius:16px;padding:12px 14px;font-size:14px;line-height:1.5;color:var(--ink);animation:znin .5s var(--ease)}
@keyframes srbrush{from{transform:translateY(-1.5px)}to{transform:translateY(1.5px)}}
@keyframes srshine{0%{transform:scale(1)}50%{transform:scale(1.15)}100%{transform:scale(1)}}
@media(prefers-reduced-motion:reduce){.v-sorriso .hero::before,.sr-mouth .tt.on,.sr-mouth.done .tt{animation:none}}

/* ===== Veterinária (pet): laranja-tangerina com verde-musgo, patinhas ===== */
.v-pet #flyer .ring{stroke:var(--p)}.v-pet #flyer .leaf{fill:var(--p)}.v-pet #flyer .ini{fill:var(--dk)}
.v-pet #intro{background:var(--glow)}
.v-pet #intro .ring{stroke:var(--p)}
.v-pet #intro .leaf{fill:var(--p)}
.v-pet #intro .ini{fill:var(--dk)}
.v-pet #intro .nm{color:var(--ink)}
.v-pet #intro .nm small{color:var(--p)}
.v-pet #intro .skip{color:color-mix(in srgb,var(--ink) 45%,transparent)}
.v-pet .nav{color:var(--ink)}
.v-pet .hero{background:linear-gradient(180deg,var(--glow),var(--cream));color:var(--ink)}
.v-pet .hero::before{content:"";position:absolute;inset:0;z-index:-1;opacity:.5;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='90' height='90' viewBox='0 0 24 24'%3E%3Cg fill='%23E9B98A' opacity='.35' transform='rotate(-18 12 12) scale(.55) translate(10 10)'%3E%3Cellipse cx='7' cy='9' rx='2' ry='2.6'/%3E%3Cellipse cx='12' cy='6.5' rx='2' ry='2.6'/%3E%3Cellipse cx='17' cy='9' rx='2' ry='2.6'/%3E%3Cpath d='M12 11.5c-3 0-6 3.6-6 6.2 0 1.7 1.4 2.3 3 2.3 1.2 0 2-.6 3-.6s1.8.6 3 .6c1.6 0 3-.6 3-2.3 0-2.6-3-6.2-6-6.2z'/%3E%3C/g%3E%3C/svg%3E");background-size:90px 90px;-webkit-mask-image:linear-gradient(180deg,#000,transparent 70%);mask-image:linear-gradient(180deg,#000,transparent 70%)}
.v-pet .aurora{opacity:.35}
.v-pet .aurora i:nth-child(1){background:var(--pale)}
.v-pet .aurora i:nth-child(2){background:var(--glow)}
.v-pet .aurora i:nth-child(3){background:color-mix(in srgb,var(--md) 14%,#fff)}
.v-pet .grain{opacity:.03}
.v-pet .chip{background:rgba(255,255,255,.8);border-color:var(--line);color:var(--ink)}
.v-pet .prof{color:var(--md)}
.v-pet .hero h1{color:var(--dk);font-family:var(--sans);font-weight:800;letter-spacing:-.04em}
.v-pet .hl{color:var(--dk)}
.v-pet .mark::after{background:color-mix(in srgb,var(--lt) 45%,transparent)}
.v-pet .sub{color:var(--muted)}
.v-pet h2.title{font-family:var(--sans);font-weight:800;letter-spacing:-.035em;color:var(--dk)}
.v-pet h2.title em{font-family:var(--serif);color:var(--p)}
.v-pet .btn-p{background:var(--p)}
.v-pet .btn-p .arr{background:var(--dk);color:#fff}
.v-pet .btn-l{background:#fff;color:var(--ink);border:1px solid var(--line)}
.v-pet .arch{border-radius:46% 54% 42% 58% / 38% 40% 60% 62%;clip-path:circle(0% at 50% 60%);transition:clip-path 1.4s cubic-bezier(.34,1.3,.64,1) .2s;background:var(--pale)}
.v-pet .hero.go .arch{clip-path:circle(80% at 50% 50%)}
.v-pet .arch::after{background:linear-gradient(0deg,color-mix(in srgb,var(--dk) 24%,transparent),transparent 36%)}
.v-pet .orbit{inset:-12px;border:2px dashed color-mix(in srgb,var(--md) 35%,transparent);border-radius:50% 50% 44% 56% / 42% 44% 56% 58%;background:none}
.v-pet .photo::before{content:"";position:absolute;z-index:2;top:-14px;right:-8px;width:52px;height:52px;border-radius:50%;background:var(--md) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23fff'%3E%3Cellipse cx='7' cy='9' rx='2' ry='2.6'/%3E%3Cellipse cx='12' cy='6.5' rx='2' ry='2.6'/%3E%3Cellipse cx='17' cy='9' rx='2' ry='2.6'/%3E%3Cpath d='M12 11.5c-3 0-6 3.6-6 6.2 0 1.7 1.4 2.3 3 2.3 1.2 0 2-.6 3-.6s1.8.6 3 .6c1.6 0 3-.6 3-2.3 0-2.6-3-6.2-6-6.2z'/%3E%3C/svg%3E") center/26px no-repeat;box-shadow:0 12px 26px -12px var(--dk);opacity:0;transform:scale(.4) rotate(-30deg);transition:opacity .6s 1.2s,transform .9s cubic-bezier(.34,1.56,.64,1) 1.2s}
.v-pet .hero.go .photo::before{opacity:1;transform:rotate(-12deg)}
.v-pet .float{background:#fff;border-radius:20px;box-shadow:0 18px 40px -18px color-mix(in srgb,var(--dk) 40%,transparent)}
.v-pet .float .ic{background:var(--p);color:#fff}
.v-pet .cue span{border-color:color-mix(in srgb,var(--ink) 30%,transparent)}
.v-pet .marquee{background:var(--md);transform:rotate(1deg) scale(1.03)}
.v-pet .marquee span{font-family:var(--sans);font-style:normal;font-weight:800;font-size:17px}
.v-pet .marquee span::after{content:"•";font-size:1.2em;color:var(--lt);opacity:1}
.v-pet .card{background:#fff;color:var(--ink);border:1px solid var(--line);border-radius:28px;box-shadow:0 -14px 30px -24px color-mix(in srgb,var(--dk) 45%,transparent);filter:none!important}
.v-pet .card:nth-child(even){background:var(--glow)}
.v-pet .card .n{color:var(--p)}
.v-pet .card .e{width:56px;height:56px;border-radius:50% 50% 46% 54%;background:var(--glow);display:grid;place-items:center;font-size:28px}
.v-pet .card:nth-child(even) .e{background:#fff}
.v-pet .card p{color:var(--muted)}
.v-pet .card .big{color:color-mix(in srgb,var(--p) 12%,transparent)}
.v-pet .spec{border-radius:24px}
.v-pet .quote p{font-family:var(--sans);font-weight:800;letter-spacing:-.03em}
.v-pet .cta{background:linear-gradient(160deg,var(--md),var(--dk))}
.v-pet .cta .rings i{border-color:rgba(255,255,255,.18)}
.v-pet .cta .btn-p{background:var(--p);color:#fff}
.v-pet .cta .btn-p .arr{background:#fff;color:var(--p)}

/* seção "Quantos anos ele tem em anos de gente?" */
.pet-s{background:var(--cream)}
.pt{max-width:520px;margin:0 auto;background:#fff;border:1px solid var(--line);border-radius:28px;padding:18px 16px 20px;box-shadow:0 30px 60px -40px color-mix(in srgb,var(--dk) 45%,transparent)}
.pt-tabs{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding-bottom:2px;margin-bottom:16px}
.pt-tabs::-webkit-scrollbar{display:none}
.pt-tab{flex:none;height:38px;padding:0 14px;border-radius:999px;background:var(--glow);color:var(--muted);font-weight:800;font-size:13px;transition:background .3s,color .3s,transform .3s var(--ease)}
.pt-tab[aria-selected="true"]{background:var(--md);color:#fff}
.pt-tab:active{transform:scale(.95)}
.pt-age{display:flex;align-items:center;justify-content:space-between;gap:12px;background:var(--glow);border-radius:20px;padding:10px}
.pt-age div{text-align:center}
.pt-age b{display:block;font-size:34px;font-weight:800;color:var(--dk);line-height:1.1;font-variant-numeric:tabular-nums}
.pt-age span{font-size:13px;color:var(--muted)}
.pt-step{width:52px;height:52px;border-radius:16px;background:#fff;border:1px solid var(--line);font-size:26px;font-weight:700;color:var(--p);transition:transform .25s var(--ease),opacity .25s}
.pt-step:active{transform:scale(.92)}
.pt-step:disabled{opacity:.35}
.pt-res{position:relative;margin-top:14px;border-radius:22px;padding:20px 16px;text-align:center;background:linear-gradient(150deg,var(--p),color-mix(in srgb,var(--p) 70%,var(--dk)));color:#fff;overflow:hidden;animation:ptpop .55s cubic-bezier(.34,1.56,.64,1)}
.pt-res b{display:block;font-size:52px;font-weight:800;letter-spacing:-.04em;line-height:1}
.pt-res span{font-size:14px;font-weight:700;opacity:.9}
.pt-paw{position:absolute;right:-10px;bottom:-14px;width:84px;height:84px;opacity:.18;transform:rotate(-18deg)}
.pt-paw svg{width:100%;height:100%}
.pt-tip{margin-top:14px;background:var(--glow);border-radius:16px;padding:12px 14px;font-size:14px;line-height:1.5;color:var(--ink);animation:znin .5s var(--ease)}
.pt-tip b{color:var(--md)}
@keyframes ptpop{0%{transform:scale(.94);opacity:.6}100%{transform:none;opacity:1}}
@media(prefers-reduced-motion:reduce){.pt-res{animation:none}}

/* ===== Estética (pele): rosé antigo com dourado champanhe ===== */
.v-pele #flyer .ring{stroke:var(--md)}.v-pele #flyer .leaf{fill:var(--p)}.v-pele #flyer .ini{fill:var(--dk)}
.v-pele #intro{background:var(--glow)}
.v-pele #intro .ring{stroke:var(--md)}
.v-pele #intro .leaf{fill:var(--p)}
.v-pele #intro .ini{fill:var(--dk)}
.v-pele #intro .nm{color:var(--ink)}
.v-pele #intro .nm small{color:var(--md)}
.v-pele #intro .skip{color:color-mix(in srgb,var(--ink) 45%,transparent)}
.v-pele .nav{color:var(--ink)}
.v-pele .hero{background:linear-gradient(180deg,var(--glow),#fff);color:var(--ink)}
.v-pele .hero::before{content:"";position:absolute;left:-30%;top:-10%;width:90%;aspect-ratio:1;z-index:-1;border-radius:50%;background:radial-gradient(circle,color-mix(in srgb,var(--lt) 35%,transparent),transparent 62%);animation:pelefloat 16s ease-in-out infinite}
.v-pele .aurora{opacity:.32}
.v-pele .aurora i:nth-child(1){background:var(--pale)}
.v-pele .aurora i:nth-child(2){background:color-mix(in srgb,var(--lt) 40%,#fff)}
.v-pele .aurora i:nth-child(3){background:#fff}
.v-pele .grain{opacity:.025}
.v-pele .chip{background:rgba(255,255,255,.85);border-color:var(--line);color:var(--ink)}
.v-pele .prof{color:var(--md);letter-spacing:.14em}
.v-pele .hero h1{color:var(--dk);font-family:var(--serif);font-weight:600;letter-spacing:-.02em}
.v-pele .hl{color:var(--dk);font-family:var(--serif);font-style:italic}
.v-pele .mark::after{background:color-mix(in srgb,var(--lt) 45%,transparent)}
.v-pele .sub{color:var(--muted)}
.v-pele h2.title{font-family:var(--serif);font-weight:600;letter-spacing:-.015em;color:var(--dk)}
.v-pele h2.title em{color:var(--p)}
.v-pele .eyebrow{color:var(--md)}
.v-pele .btn-p{background:var(--p)}
.v-pele .btn-p .arr{background:color-mix(in srgb,var(--lt) 70%,#fff);color:var(--dk)}
.v-pele .btn-l{background:#fff;color:var(--ink);border:1px solid var(--line)}
.v-pele .arch{border-radius:999px 999px 36px 36px;clip-path:inset(100% 0 0 0 round 999px 999px 36px 36px);transition:clip-path 1.4s var(--ease2) .2s;background:var(--pale)}
.v-pele .hero.go .arch{clip-path:inset(0 0 0 0 round 999px 999px 36px 36px)}
.v-pele .arch::after{background:linear-gradient(0deg,color-mix(in srgb,var(--dk) 20%,transparent),transparent 34%)}
.v-pele .orbit{inset:-12px;border:1.5px solid color-mix(in srgb,var(--md) 45%,transparent);border-radius:999px 999px 44px 44px;background:none}
.v-pele .photo::before{content:"";position:absolute;z-index:2;top:-12px;right:-6px;width:46px;height:46px;border-radius:50%;background:linear-gradient(140deg,color-mix(in srgb,var(--lt) 60%,#fff),var(--md));box-shadow:0 12px 26px -12px var(--dk);opacity:0;transform:scale(.4);transition:opacity .6s 1.2s,transform .9s cubic-bezier(.34,1.56,.64,1) 1.2s}
.v-pele .photo::after{content:"✦";position:absolute;z-index:3;top:-3px;right:6px;width:22px;font-size:20px;line-height:28px;text-align:center;color:#fff;opacity:0;transition:opacity .6s 1.5s}
.v-pele .hero.go .photo::before{opacity:1;transform:none}
.v-pele .hero.go .photo::after{opacity:1}
.v-pele .float{background:#fff;border-radius:20px;box-shadow:0 18px 40px -18px color-mix(in srgb,var(--dk) 40%,transparent)}
.v-pele .float .ic{background:var(--p);color:#fff}
.v-pele .cue span{border-color:color-mix(in srgb,var(--ink) 30%,transparent)}
.v-pele .marquee{background:var(--dk)}
.v-pele .marquee span{font-family:var(--serif);font-style:italic;font-weight:500;font-size:18px}
.v-pele .marquee span::after{content:"✦";font-style:normal;font-size:.75em;color:var(--lt);opacity:1}
.v-pele .card{background:#fff;color:var(--ink);border:1px solid var(--line);border-radius:26px;box-shadow:0 -14px 30px -24px color-mix(in srgb,var(--dk) 40%,transparent);filter:none!important}
.v-pele .card:nth-child(even){background:var(--glow)}
.v-pele .card .n{color:var(--md)}
.v-pele .card .e{width:56px;height:56px;border-radius:50%;background:var(--glow);display:grid;place-items:center;font-size:26px;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--lt) 55%,transparent)}
.v-pele .card:nth-child(even) .e{background:#fff}
.v-pele .card h3{font-family:var(--serif);font-weight:600}
.v-pele .card p{color:var(--muted)}
.v-pele .card .big{color:color-mix(in srgb,var(--p) 10%,transparent)}
.v-pele .spec{border-radius:22px}
.v-pele .quote p{font-family:var(--serif);font-style:italic}
.v-pele .cta{background:linear-gradient(160deg,var(--p),var(--dk))}
.v-pele .cta .rings i{border-color:color-mix(in srgb,var(--lt) 35%,transparent)}
.v-pele .cta .btn-p{background:#fff;color:var(--dk)}
.v-pele .cta .btn-p .arr{background:var(--p);color:#fff}
@keyframes pelefloat{0%,100%{transform:translate(0,0)}50%{transform:translate(8%,6%)}}

/* seção "Monte a sua rotina de pele" */
.pele-s{background:linear-gradient(180deg,#fff,var(--glow))}
.sk{max-width:520px;margin:0 auto;background:#fff;border:1px solid var(--line);border-radius:28px;padding:18px 16px 20px;box-shadow:0 30px 60px -40px color-mix(in srgb,var(--dk) 45%,transparent)}
.sk-tabs{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding-bottom:2px;margin-bottom:12px}
.sk-tabs::-webkit-scrollbar{display:none}
.sk-tab{flex:none;height:38px;padding:0 15px;border-radius:999px;background:var(--glow);color:var(--muted);font-weight:700;font-size:13px;transition:background .3s,color .3s,transform .3s var(--ease)}
.sk-tab[aria-selected="true"]{background:var(--p);color:#fff}
.sk-tab:active{transform:scale(.95)}
.sk-time{position:relative;display:grid;grid-template-columns:1fr 1fr;background:var(--glow);border-radius:999px;padding:4px;margin-bottom:14px}
.sk-time>i{position:absolute;top:4px;bottom:4px;left:4px;width:calc(50% - 4px);border-radius:999px;background:linear-gradient(140deg,color-mix(in srgb,var(--lt) 65%,#fff),var(--lt));box-shadow:0 8px 18px -10px var(--md);transition:transform .45s var(--ease),background .45s}
.sk-time.night>i{transform:translateX(100%);background:linear-gradient(140deg,var(--p),var(--dk))}
.sk-time button{position:relative;z-index:1;height:40px;display:flex;align-items:center;justify-content:center;gap:7px;font-weight:700;font-size:14px;color:var(--muted);transition:color .35s}
.sk-time button svg{width:18px;height:18px}
.sk-time button[aria-pressed="true"]{color:var(--dk)}
.sk-time.night button[aria-pressed="true"]{color:#fff}
.sk-steps{list-style:none;margin:0;padding:0;display:grid;gap:8px;position:relative}
.sk-steps li{animation:skin .5s var(--ease) both}
.sk-step{width:100%;display:flex;align-items:flex-start;gap:12px;text-align:left;padding:12px;border-radius:18px;border:1px solid var(--line);background:#fff;transition:background .35s,border-color .35s,transform .25s var(--ease)}
.sk-step:active{transform:scale(.98)}
.sk-step.on{background:var(--glow);border-color:color-mix(in srgb,var(--p) 35%,transparent)}
.sk-n{flex:none;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:14px;color:var(--md);background:color-mix(in srgb,var(--lt) 22%,#fff);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--lt) 60%,transparent);transition:background .35s,color .35s,transform .45s cubic-bezier(.34,1.56,.64,1)}
.sk-n svg{width:17px;height:17px}
.sk-step.on .sk-n{background:var(--p);color:#fff;box-shadow:none;transform:rotate(360deg)}
.sk-tx b{display:block;font-size:15px;color:var(--dk)}
.sk-tx small{display:block;margin-top:2px;font-size:13.5px;line-height:1.45;color:var(--muted)}
.sk-bar{height:6px;border-radius:99px;background:var(--glow);margin-top:14px;overflow:hidden}
.sk-bar i{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,var(--lt),var(--p));transform-origin:left;transition:transform .55s var(--ease)}
.sk-msg{margin-top:10px;text-align:center;font-size:14px;color:var(--muted);animation:znin .5s var(--ease)}
.sk-msg.ok{color:var(--dk);font-weight:700}
@keyframes skin{0%{opacity:0;transform:translateY(10px)}100%{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){.sk-steps li,.sk-msg{animation:none}.sk-step.on .sk-n{transform:none}}

/* ===== página infantil (interruptor em Meu perfil), por cima de qualquer profissão ===== */
.pp.kids #flyer .ring{stroke:var(--p)}.pp.kids #flyer .leaf{fill:var(--p)}.pp.kids #flyer .ini{fill:var(--dk)}
.pp.kids #intro{background:var(--glow)}
.pp.kids #intro .ring{stroke:var(--p)}
.pp.kids #intro .leaf{fill:var(--p)}
.pp.kids #intro .ini{fill:var(--dk)}
.pp.kids #intro .nm{color:var(--ink)}
.pp.kids #intro .nm small{color:var(--p)}
.pp.kids #intro .skip{color:color-mix(in srgb,var(--ink) 45%,transparent)}
.pp.kids .nav{color:var(--ink)}
.pp.kids .hero{background:linear-gradient(180deg,var(--glow),var(--cream));color:var(--ink)}
.pp.kids .aurora{opacity:.5}
.pp.kids .grain{opacity:.035}
.pp.kids .chip{background:rgba(255,255,255,.75);border-color:var(--line);color:var(--ink)}
.pp.kids .prof{color:var(--p)}
.pp.kids .hl{color:color-mix(in srgb,var(--dk) 80%,var(--p))}
.pp.kids .mark::after{background:color-mix(in srgb,var(--lt) 55%,transparent)}
.pp.kids .sub{color:var(--muted)}
.pp.kids .btn-l{background:#fff;color:var(--ink);border:1px solid var(--line)}
.pp.kids .float{background:#fff;box-shadow:0 18px 40px -18px color-mix(in srgb,var(--dk) 40%,transparent)}
.pp.kids .cue span{border-color:color-mix(in srgb,var(--ink) 30%,transparent)}
.pp.kids .card{background:#fff;color:var(--ink);border:1px solid var(--line);box-shadow:0 -14px 30px -24px color-mix(in srgb,var(--dk) 45%,transparent)}
.pp.kids .card{filter:none!important}
.pp.kids .card:nth-child(even){background:var(--glow)}
.pp.kids .card .n{color:var(--p)}
.pp.kids .card .e{width:56px;height:56px;border-radius:18px;background:var(--glow);display:grid;place-items:center;font-size:28px}
.pp.kids .card:nth-child(even) .e{background:#fff}
.pp.kids .card p{color:var(--muted)}
.pp.kids .card .big{color:color-mix(in srgb,var(--p) 12%,transparent)}
.pp.kids .cta{background:linear-gradient(160deg,var(--p),var(--md))}
.pp.kids .cta .rings i{border-color:rgba(255,255,255,.22)}
.pp.kids .cta .btn-p{background:#fff;color:var(--dk)}
.pp.kids .cta .btn-p .arr{background:var(--p);color:#fff}
.pp.kids .hero{position:relative}
.pp.kids .hero::before,.pp.kids .spine{display:none}
.pp.kids .hero h1,.pp.kids h2.title,.pp.kids .card h3,.pp.kids .quote p,.pp.kids .cta p.q,.pp.kids .giant,.pp.kids #intro .nm{font-family:var(--serif);font-weight:700;font-style:normal;text-transform:none;letter-spacing:-.01em}
.pp.kids .hero h1{line-height:1.02;font-size:clamp(44px,12vw,88px)}
.pp.kids .hl{font-family:var(--sans);font-style:normal;font-weight:800}
.pp.kids h2.title em,.pp.kids .quote p span.em{font-style:normal;color:var(--p);text-decoration:underline wavy color-mix(in srgb,var(--lt) 80%,transparent);text-underline-offset:6px;text-decoration-thickness:2px}
.pp.kids .mark::after{height:.32em;border-radius:99px;background:color-mix(in srgb,#FFD36E 70%,transparent);opacity:1}
.pp.kids .arch{border-radius:42% 58% 50% 50% / 48% 44% 56% 52%;clip-path:circle(0% at 50% 60%);transition:clip-path 1.4s cubic-bezier(.34,1.3,.64,1) .2s;animation:blob 14s ease-in-out infinite alternate;background:var(--pale);box-shadow:inset 0 0 0 8px #fff}
.pp.kids .hero.go .arch{clip-path:circle(80% at 50% 50%)}
.pp.kids .arch::after{background:none}
.pp.kids .orbit{inset:-12px;border-radius:50%;border:3px dashed color-mix(in srgb,var(--lt) 70%,transparent);background:none;box-shadow:none;transform:none;clip-path:none}
.pp.kids .float{border-radius:999px;border:2px solid var(--pale)}
.pp.kids .kd-bear{width:auto;height:76px;padding:0;border:0;background:none;box-shadow:none;border-radius:0;filter:drop-shadow(0 8px 10px color-mix(in srgb,var(--dk) 22%,transparent));transition-delay:1.7s!important;animation:kdwave 3.5s ease-in-out 2.6s infinite;transform-origin:50% 90%}
@keyframes kdwave{0%,100%{transform:rotate(0)}20%{transform:rotate(-8deg)}40%{transform:rotate(6deg)}60%{transform:rotate(0)}}
.pp.kids .kd-hero{position:absolute;inset:0;z-index:-1;pointer-events:none;overflow:hidden}
.pp.kids .kd{position:absolute;opacity:0;transition:opacity 1s 1s}
.pp.kids .hero.go .kd{opacity:1}
.pp.kids .kd-c1{width:96px;top:74px;right:-18px;animation:kdfloat 9s ease-in-out infinite}
.pp.kids .kd-c2{width:70px;top:46%;left:-22px;animation:kdfloat 11s ease-in-out infinite reverse}
.pp.kids .kd-s1{width:26px;top:150px;right:62px;animation:kdtwinkle 3s ease-in-out infinite}
.pp.kids .kd-s2{width:18px;top:58%;right:14px;animation:kdtwinkle 4s ease-in-out 1s infinite}
.pp.kids .kd-b1{width:26px;bottom:14%;left:12px;animation:kdfloat 7s ease-in-out infinite}
@keyframes kdfloat{50%{transform:translateY(-12px)}}
@keyframes kdtwinkle{50%{transform:scale(.7) rotate(20deg);opacity:.6}}
.pp.kids .eyebrow::before{width:16px;height:16px;opacity:1;background:no-repeat center/contain url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 2.5l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.4l-5.6 3.1 1.3-6.2L3 9l6.3-.7z' fill='%23FFD36E' stroke='%23E9AE2C' stroke-width='1.2'/%3E%3C/svg%3E")}
.pp.kids .btn{border-radius:999px;box-shadow:0 6px 0 -1px color-mix(in srgb,var(--dk) 30%,transparent)}
.pp.kids .btn:active{transform:translateY(3px);box-shadow:0 2px 0 -1px color-mix(in srgb,var(--dk) 30%,transparent)}
.pp.kids .card{border-radius:32px;border:2px solid var(--pale)}
.pp.kids .card .e{border-radius:50%}
.pp.kids .spec{border-radius:28px;border-width:2px}
.pp.kids .spec .e{border-radius:50%}
.pp.kids .marquee{background:var(--p);color:#fff;transform:rotate(-1.4deg) scale(1.03)}
.pp.kids .marquee span{font-family:var(--serif);font-style:normal;font-weight:700}
.pp.kids .marquee span::after{content:"★";color:#FFD36E}
.pp.kids .cta{background:linear-gradient(160deg,var(--p),var(--md))}
.pp.kids .bk,.pp.kids .story,.pp.kids .tk,.pp.kids .pn,.pp.kids .wk{border-radius:30px;border-width:2px}
.pp.kids .pad:not(.cta){background-image:radial-gradient(color-mix(in srgb,var(--lt) 16%,transparent) 1.6px,transparent 1.8px);background-size:24px 24px}

@media (prefers-reduced-motion: reduce){
  .pp *,.pp *::before,.pp *::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;transition-delay:0ms!important}
}

/* bichinhos da página infantil: sempre ao lado do texto ou nas bordas, nunca em cima da pessoa */
.pp .kp{display:block;pointer-events:none;user-select:none;-webkit-user-drag:none}
.pp.kids .eyebrow.rv,.pp.kids .eyebrow{display:inline-flex;align-items:center;gap:10px}
.pp.kids .kp-ey{width:auto;height:58px;margin:-14px 0 -12px 2px;filter:drop-shadow(0 6px 8px color-mix(in srgb,var(--dk) 18%,transparent));animation:kpbob 4.2s ease-in-out infinite;transform-origin:50% 90%}
.pp.kids .quote{overflow:visible}
.pp.kids .kp-q{position:absolute;width:auto;height:72px;z-index:2;filter:drop-shadow(0 8px 10px color-mix(in srgb,var(--dk) 20%,transparent))}
.pp.kids .kp-q1{left:14px;bottom:-30px;animation:kpbob 5s ease-in-out infinite}
.pp.kids .kp-q2{right:14px;bottom:-26px;animation:kpswim 6s ease-in-out infinite}
.pp.kids .kp-parade{display:flex;flex-wrap:wrap;justify-content:center;gap:6px 10px;margin:34px auto 0;max-width:760px}
.pp.kids .kp-pa{height:60px;width:auto;filter:drop-shadow(0 6px 8px rgba(0,0,0,.18));animation:kpbob 3.6s ease-in-out infinite}
.pp.kids .kp-pa:nth-child(3n+2){animation-delay:-1.2s}.pp.kids .kp-pa:nth-child(3n){animation-delay:-2.4s}
@media(min-width:760px){.pp.kids .kp-ey{height:66px}.pp.kids .kp-q{height:92px}.pp.kids .kp-q1{left:6%}.pp.kids .kp-q2{right:6%}.pp.kids .kp-pa{height:74px}}
@keyframes kpbob{0%,100%{transform:translateY(0) rotate(-2deg)}50%{transform:translateY(-5px) rotate(2deg)}}
@keyframes kpswim{0%,100%{transform:translateX(0) rotate(0)}50%{transform:translateX(-8px) rotate(-4deg)}}
@media(prefers-reduced-motion:reduce){.pp.kids .kp{animation:none!important}}
`
