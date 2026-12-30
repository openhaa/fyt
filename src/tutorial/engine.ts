import { buttonVariants } from "@/components/ui/button";
import { toast } from "sonner";
import { freshSteps, guides, guidesFor, reviewSteps, type Step } from "./guides";
import { getPrefs, markSeen, prefsReady } from "./store";
import "./tutorial.css";

/**
 * Tutorial guiado: destaca uma parte da tela, ofusca o resto e explica em um balão.
 * Não escreve nos campos: os exemplos são desenhados por cima deles.
 */
type Box = { left: number; top: number; right: number; bottom: number };
type Placed = { width: number; height: number; cut: number };
type Running = {
  root: HTMLDialogElement; layer: HTMLElement | null; scroller: Element | null; startTop: number; ids: string[]; steps: Step[]; first: boolean; index: number;
  fixed: boolean; changedAt: number; still: number; ready: boolean; before: string; placed: Placed | null; lostAt: number; focus: Box | null; drawnAt: number; frame: number; timers: number[];
};

const SPACE = 8, EDGE = 12, GAP = 16;
let route = "/", timer = 0, resting = false, running: Running | null = null;
/** "Pular" vale até o aplicativo ser aberto de novo. */
const skipped = new Set<string>();

const visible = (element: Element | null | undefined): element is HTMLElement => !!element && element.getClientRects().length > 0;
/** Diálogo ou tela cheia por cima da página. Enquanto existir, só ele pode ser explicado. */
const topLayer = () => [...document.querySelectorAll<HTMLElement>('[data-slot="dialog-content"][data-state="open"], [data-guide]')].filter(visible).at(-1) ?? null;
const input = (id: string, layer: HTMLElement | null) => (layer ?? document).querySelector<HTMLElement>(id);

/** "#id" é um campo e leva junto o rótulo; qualquer outro nome é o `data-tour` da parte. */
function findOne(target: string, layer: HTMLElement | null) {
  if (!target.startsWith("#")) return [...(layer ?? document).querySelectorAll(`[data-tour="${target}"]`)].find(visible) ?? null;
  const field = input(target, layer);
  let holder = field?.parentElement;
  while (holder && holder !== layer && !holder.querySelector(`label[for="${target.slice(1)}"]`)) holder = holder.parentElement;
  return [holder, field].find(visible) ?? null;
}
const find = (target: Step["target"], layer: HTMLElement | null) => [target ?? []].flat().map(item => findOne(item, layer)).filter(item => item !== null);
const anchor = (id: string) => guides[id].needs ?? guides[id].steps.find(step => step.target)!.target;
const fits = (id: string, layer: HTMLElement | null) => find(anchor(id), layer).length > 0;
const inSight = (id: string) => { const box = union(find(anchor(id), null)); return box.top < innerHeight * 0.75 && box.bottom > 80; };

function union(elements: Element[]): Box {
  const boxes = elements.map(item => item.getBoundingClientRect());
  return { left: Math.min(...boxes.map(item => item.left)), top: Math.min(...boxes.map(item => item.top)), right: Math.max(...boxes.map(item => item.right)), bottom: Math.max(...boxes.map(item => item.bottom)) };
}
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? "");

// ---------- quando aparece ----------
function check() {
  const { off, seen } = getPrefs().tutorial;
  if (running || resting || off || !prefsReady()) return;
  const layer = topLayer();
  if (!layer && typing()) return;
  const id = guidesFor(route, layer?.dataset.guide ?? null, !!layer).find(item => !seen.includes(item) && !skipped.has(item) && fits(item, layer) && (!guides[item].onSight || inSight(item)));
  if (id) begin([id], freshSteps(guides[id], seen), layer, true);
}
function schedule() { window.clearTimeout(timer); if (!running) timer = window.setTimeout(check, 450); }
/** Depois de uma explicação, a seguinte espera a pessoa mexer na tela, para os balões não virem em fila. */
const touched = () => { if (!running) { resting = false; schedule(); } };

/** Liga o tutorial enquanto a pessoa está dentro do aplicativo. */
export function watch() {
  const observer = new MutationObserver(schedule);
  observer.observe(document.body, { childList: true, subtree: true });
  window.addEventListener("click", touched, true); window.addEventListener("keydown", touched, true);
  window.addEventListener("scroll", schedule, true); window.addEventListener("focusout", schedule);
  window.addEventListener("keydown", escape, true);
  schedule();
  return () => {
    observer.disconnect(); window.clearTimeout(timer); end(); skipped.clear(); resting = false;
    window.removeEventListener("click", touched, true); window.removeEventListener("keydown", touched, true);
    window.removeEventListener("scroll", schedule, true); window.removeEventListener("focusout", schedule);
    window.removeEventListener("keydown", escape, true);
  };
}
export function setRoute(path: string) { route = path; resting = false; end(); schedule(); }
export const forgetSkipped = () => skipped.clear();

/** Botão Como usar: mostra de novo tudo o que cabe na tela ou no formulário aberto. */
export function review() {
  const layer = topLayer(), ids = guidesFor(route, layer?.dataset.guide ?? null, !!layer).filter(id => fits(id, layer));
  if (!ids.length) { toast("Esta parte ainda não tem explicação."); return; }
  begin(ids, reviewSteps(ids), layer, false);
}

// ---------- o balão ----------
function begin(ids: string[], all: Step[], layer: HTMLElement | null, first: boolean) {
  const steps = all.filter(step => !step.target || find(step.target, layer).length > 0);
  // Tudo o que havia aqui já foi explicado em outra tela.
  if (!steps.some(step => step.target)) { if (first) markSeen(ids); return; }
  end();
  const root = document.createElement("dialog"), link = "tour-link";
  root.id = "tutorial"; root.className = "print:hidden";
  root.setAttribute("aria-labelledby", "tour-title"); root.setAttribute("aria-describedby", "tour-text");
  root.innerHTML = `<i class="tour-glass"></i><i class="tour-glass"></i><i class="tour-glass"></i><i class="tour-glass"></i><div class="tour-focus"></div><div class="tour-examples" aria-hidden="true"></div>
    <div class="tour-finger" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 11.5V5a1.8 1.8 0 0 1 3.6 0v5l4.7.9a2.6 2.6 0 0 1 2.1 2.9l-.5 3.7A4 4 0 0 1 15 21h-2.6a4 4 0 0 1-3-1.4L5.3 15a1.6 1.6 0 0 1 2.2-2.3z" fill="#fff" stroke="#0b0a14" stroke-width="1.2" stroke-linejoin="round"/></svg></div>
    <div class="tour-balloon dark"><img class="tour-image" src="/brand/fyt-emblema.webp" alt="" hidden><h2 id="tour-title"></h2><p id="tour-text"></p><p class="tour-note" hidden>O que aparece em amarelo é só um exemplo. Nada foi preenchido.</p>
      <div class="tour-count"><span class="tour-bar"><i></i></span><span class="tour-number"></span></div>
      <div class="tour-buttons"><button type="button" class="${buttonVariants({ variant: "outline", size: "lg" })}" data-do="back">Voltar</button><button type="button" class="${buttonVariants({ size: "lg" })}" data-do="next"></button></div>
      <div class="tour-leave">${first ? `<button type="button" class="${link}" data-do="skip">Pular explicação</button><button type="button" class="${link}" data-do="never">Nunca mais mostrar</button>` : `<button type="button" class="${link}" data-do="close">Fechar explicação</button>`}</div></div>`;
  document.body.append(root);
  const isDialog = layer?.dataset.slot === "dialog-content", scroller = isDialog ? layer : layer ? null : document.scrollingElement;
  running = { root, layer, scroller, startTop: scroller?.scrollTop ?? 0, ids, steps, first, index: 0, fixed: false, changedAt: 0, still: 0, ready: false, before: "", placed: null, lostAt: 0, focus: null, drawnAt: 0, frame: 0, timers: [] };
  if (!layer) document.body.style.paddingBottom = "60vh"; // folga para o fim da página também subir
  if (layer) layer.style.transition = "none"; // subir a caixa aos poucos estragaria a medida do passo seguinte
  root.showModal();
  root.addEventListener("cancel", event => { event.preventDefault(); leave("skip"); });
  root.addEventListener("click", event => {
    const target = event.target as Element, action = target.closest<HTMLElement>("[data-do]")?.dataset.do;
    if (action === "next" || (!action && target.closest(".tour-focus"))) move(1);
    else if (action === "back") move(-1);
    else if (action) leave(action as Leave);
  });
  root.addEventListener("keydown", event => { if (event.key === "ArrowRight") move(1); if (event.key === "ArrowLeft") move(-1); });
  root.addEventListener("wheel", event => { if (!(event.target as Element).closest(".tour-balloon")) event.preventDefault(); }, { passive: false });
  // O formulário por baixo fecharia com um toque fora dele e puxaria o foco de volta.
  for (const name of ["pointerdown", "keydown", "focusin", "focusout"]) root.addEventListener(name, event => event.stopPropagation());
  show();
  const loop = () => { if (running?.root !== root) return; draw(); if (running?.root === root) running.frame = requestAnimationFrame(loop); };
  loop();
}

function escape(event: KeyboardEvent) {
  if (!running || event.key !== "Escape") return;
  // Antes do diálogo de baixo, que também fecha com Esc.
  event.preventDefault(); event.stopImmediatePropagation(); leave("skip");
}
function move(by: number) {
  const now = running!;
  if (Date.now() - now.changedAt < 350) return; // toque duplo não pula um balão
  const next = now.index + by;
  if (next < 0) return;
  if (next >= now.steps.length) { leave("done"); return; }
  now.index = next; show();
}

type Leave = "skip" | "never" | "close" | "done";
function leave(how: Leave) {
  const now = running;
  if (!now) return;
  if (now.first && how === "skip") now.ids.forEach(id => skipped.add(id));
  if (how === "done" || how === "never") markSeen([...now.ids, ...now.steps.slice(0, how === "done" ? undefined : now.index + 1).flatMap(step => step.once ? [`c:${step.once}`] : [])]);
  end();
  resting = true;
  now.scroller?.scrollTo({ top: now.startTop, behavior: calm() ? "auto" : "smooth" });
  if (how === "never") toast("Certo. Para rever, toque em Como usar.");
}
function end() {
  const now = running;
  if (!now) return;
  running = null; cancelAnimationFrame(now.frame); now.timers.forEach(window.clearTimeout);
  now.root.close(); now.root.remove();
  document.body.style.paddingBottom = ""; if (now.layer) now.layer.style.transform = now.layer.style.transition = "";
  if (typing()) (document.activeElement as HTMLElement).blur(); // o teclado do celular não abre sozinho
}

const part = <T extends HTMLElement = HTMLElement>(selector: string) => running!.root.querySelector<T>(selector)!;
function show() {
  const now = running!, step = now.steps[now.index];
  now.timers.forEach(window.clearTimeout); now.timers = [];
  Object.assign(now, { changedAt: Date.now(), still: 0, ready: false, before: "", placed: null, lostAt: 0 });
  part(".tour-balloon").classList.remove("on"); part(".tour-finger").classList.remove("on"); part(".tour-examples").replaceChildren();
  part("#tour-title").textContent = step.title; part("#tour-text").textContent = step.text;
  part(".tour-image").hidden = !step.logo; part(".tour-note").hidden = !step.example;
  part(".tour-count").hidden = now.steps.length === 1;
  part(".tour-bar i").style.width = `${((now.index + 1) / now.steps.length) * 100}%`;
  part(".tour-number").textContent = `${now.index + 1} de ${now.steps.length}`;
  part('[data-do="back"]').hidden = now.index === 0;
  part('[data-do="next"]').textContent = now.index === now.steps.length - 1 ? "Entendi" : "Próximo";
  part('[data-do="next"]').focus({ preventScroll: true });
  const elements = find(step.target, now.layer);
  now.fixed = false;
  for (let item: Element | null = elements[0] ?? null; item && item !== now.layer; item = item.parentElement) if (item.tagName === "HEADER" || getComputedStyle(item).position === "fixed") now.fixed = true;
  scrollTo(elements);
}

/** Parte da janela em que o alvo pode aparecer: dentro do diálogo, ou entre o cabeçalho e a barra de baixo. */
function frame(): Box {
  const now = running!;
  if (now.scroller && now.layer) { const { left, top, right, bottom } = now.layer.getBoundingClientRect(); return { left: Math.max(0, left), top: Math.max(0, top), right: Math.min(innerWidth, right), bottom: Math.min(innerHeight, bottom) }; }
  const full = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
  if (now.layer || now.fixed) return full;
  const bar = document.querySelector(".mobile-nav");
  return { ...full, top: document.querySelector(".app-header")?.getBoundingClientRect().bottom ?? 0, bottom: visible(bar) ? bar.getBoundingClientRect().top : innerHeight };
}
function scrollTo(elements: Element[]) {
  const now = running!, { scroller, layer } = now;
  if (!elements.length || !scroller || now.fixed) return;
  if (layer) layer.style.transform = "";
  const view = frame(), box = union(elements), height = box.bottom - box.top, balloon = part(".tour-balloon").offsetHeight + 50;
  // Alvo pequeno fica perto do meio, mas alto o bastante para o balão caber embaixo; alvo grande encosta no topo.
  const top = Math.max(16, Math.min((view.bottom - view.top - height) / 2, innerHeight - balloon - height - view.top));
  const missing = box.top - view.top - top, left = scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop;
  // Formulário curto não rola o bastante: a caixa inteira sobe só enquanto este balão está aberto.
  if (layer && missing > left && box.bottom - left + balloon > innerHeight && box.top - left < balloon) layer.style.transform = `translateY(${left - missing}px)`;
  scroller.scrollBy({ top: missing, behavior: calm() ? "auto" : "smooth" });
}

/** O alvo sumiu, porque a tela mudou por baixo: tira o passo da lista e segue. */
function drop() {
  const now = running!;
  now.steps.splice(now.index, 1);
  if (!now.steps.length) { end(); return; }
  now.index = Math.min(now.index, now.steps.length - 1); show();
}

// ---------- desenho, a cada quadro ----------
function draw() {
  const now = running!, step = now.steps[now.index], width = innerWidth, height = innerHeight;
  if (now.layer && !now.layer.isConnected) { end(); return; }
  const elements = find(step.target, now.layer);
  let target: Box | null = null;
  if (elements.length) {
    const box = union(elements), view = frame();
    target = { left: Math.max(box.left - SPACE, view.left + 3), top: Math.max(box.top - SPACE, view.top + 3), right: Math.min(box.right + SPACE, view.right - 3), bottom: Math.min(box.bottom + SPACE, view.bottom - 3) };
    if (target.bottom - target.top < 12 || target.right < target.left) target = null; // ainda fora da janela, a caminho
  }
  if (step.target && !target) {
    now.lostAt ||= Date.now();
    if (Date.now() - now.lostAt > 1200) { if (!elements.length) { drop(); return; } now.lostAt = 0; scrollTo(elements); }
  } else now.lostAt = 0;

  const mark = target ? [target.left, target.top, target.right, target.bottom].map(Math.round).join() : "-", moved = mark !== now.before;
  now.still = moved ? 0 : now.still + 1; now.before = mark;
  if (!now.ready && (now.still >= 5 || Date.now() - now.changedAt > 2500)) { now.ready = true; now.placed = null; typeExamples(step); }
  if (now.ready && (moved || !now.placed || now.placed.width !== width || now.placed.height !== height)) now.placed = place(target, width, height);
  if (target && now.placed?.cut) target.bottom = Math.max(target.top + 44, Math.min(target.bottom, now.placed.cut));

  // O destaque desliza de um alvo para o outro.
  const goal = target ?? { left: width / 2, top: height / 2, right: width / 2, bottom: height / 2 }, time = performance.now();
  const pace = calm() || !now.focus ? 1 : 1 - Math.exp((now.drawnAt - time) / 70), focus = now.focus ??= { ...goal };
  now.drawnAt = time;
  for (const side of ["left", "top", "right", "bottom"] as const) { focus[side] += (goal[side] - focus[side]) * pace; if (Math.abs(goal[side] - focus[side]) < 0.5) focus[side] = goal[side]; }
  const put = (element: HTMLElement, x: number, y: number, w: number, h: number) => { element.style.transform = `translate(${x}px, ${y}px)`; element.style.width = `${Math.max(0, w)}px`; element.style.height = `${Math.max(0, h)}px`; };
  const [above, below, before, after] = now.root.querySelectorAll<HTMLElement>(".tour-glass");
  put(above, 0, 0, width, focus.top); put(below, 0, focus.bottom, width, height - focus.bottom);
  put(before, 0, focus.top, focus.left, focus.bottom - focus.top); put(after, focus.right, focus.top, width - focus.right, focus.bottom - focus.top);
  put(part(".tour-focus"), focus.left, focus.top, focus.right - focus.left, focus.bottom - focus.top);
  part(".tour-focus").classList.toggle("empty", !target);

  for (const example of part(".tour-examples").children as HTMLCollectionOf<HTMLElement>) {
    const field = input(example.dataset.field!, now.layer)?.getBoundingClientRect();
    example.hidden = !field || !target || field.bottom > target.bottom + 1 || field.top < target.top;
    if (field && !example.hidden) put(example, field.left, field.top, field.width, field.height);
  }
  const button = now.ready && target && step.tap ? (step.tap === true ? elements[0] : findOne(step.tap, now.layer)) : null;
  part(".tour-finger").classList.toggle("on", !!button);
  if (button) { const box = button.getBoundingClientRect(); part(".tour-finger").style.transform = `translate(${Math.min(box.left + box.width / 2, width - 36)}px, ${Math.min(box.top + box.height / 2, height - 40)}px)`; }
}

function place(target: Box | null, width: number, height: number): Placed {
  const balloon = part(".tour-balloon"), w = balloon.offsetWidth, h = balloon.offsetHeight, style = getComputedStyle(running!.root);
  const top = EDGE + (parseFloat(style.paddingTop) || 0), bottom = EDGE + (parseFloat(style.paddingBottom) || 0), within = (value: number, max: number) => Math.max(EDGE, Math.min(value, max));
  let x = (width - w) / 2, y = Math.max(top, (height - h) / 2), cut = 0;
  if (target) {
    x = within((target.left + target.right) / 2 - w / 2, width - w - EDGE); y = Math.max(top, Math.min((target.top + target.bottom) / 2 - h / 2, height - h - bottom));
    if (target.bottom + GAP + h <= height - bottom) y = target.bottom + GAP;
    else if (target.top - GAP - h >= top) y = target.top - GAP - h;
    else if (target.right + GAP + w <= width - EDGE) x = target.right + GAP;
    else if (target.left - GAP - w >= EDGE) x = target.left - GAP - w;
    else { y = height - h - bottom; cut = y - GAP; } // alvo maior que a tela: o balão fica embaixo e o destaque termina antes dele
  }
  balloon.style.left = `${x}px`; balloon.style.top = `${y}px`; balloon.classList.add("on");
  return { width, height, cut };
}

function typeExamples(step: Step) {
  const now = running!;
  let wait = 250;
  for (const [field, text] of Object.entries(step.example ?? {})) {
    const real = input(field, now.layer);
    if (!real) continue;
    const ghost = document.createElement("div"), span = document.createElement("span");
    ghost.dataset.field = field; ghost.classList.toggle("lines", real.tagName === "TEXTAREA"); ghost.append(span); part(".tour-examples").append(ghost);
    if (calm()) { span.textContent = text; continue; }
    for (let end = 1; end <= text.length; end++) now.timers.push(window.setTimeout(() => { span.textContent = text.slice(0, end); }, wait += 45));
    wait += 250;
  }
}
