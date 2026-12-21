/* CPBG888: fachada com o pintor (rolagem + arrastar) e pedido de orçamento em 5 respostas */
(() => {
  const D = window.CPBG || { zap: "5548996866563", perfis: {}, nomes: {} };
  const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lim = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- menu de serviços ---------- */
  const btnMega = document.getElementById("btn-mega"), mega = document.getElementById("mega");
  if (btnMega && mega) {
    const abre = (sim) => { btnMega.setAttribute("aria-expanded", String(sim)); mega.hidden = !sim; };
    btnMega.addEventListener("click", () => abre(mega.hidden));
    document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && !mega.hidden) { abre(false); btnMega.focus(); } });
    document.addEventListener("click", (ev) => { if (!mega.hidden && !ev.target.closest(".menu__serv")) abre(false); });
    mega.addEventListener("click", (ev) => { if (ev.target.closest("a")) abre(false); });
  }

  /* ---------- fachada ---------- */
  const svg = document.getElementById("fachada");
  if (svg) {
    const corte = document.getElementById("corte"), corda = document.getElementById("corda"), pintor = document.getElementById("pintor");
    const faixa = document.getElementById("altura"), heroi = svg.closest("section");
    const Y0 = 110, Y1 = 496;
    let base = 0.4, rolagem = 0, pedido = 0;
    const desenha = () => {
      const p = lim(base + rolagem * (1 - base), 0, 1), y = Y0 + p * (Y1 - Y0);
      pintor.setAttribute("transform", `translate(294 ${y.toFixed(1)}) scale(1.35)`);
      corda.setAttribute("y2", y.toFixed(1));
      corte.setAttribute("height", Math.max(0, y - 56).toFixed(1));
      faixa.value = Math.round(p * 100);
    };
    const agenda = () => { if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; desenha(); }); };
    const naRolagem = () => {
      const r = heroi.getBoundingClientRect();
      rolagem = lim(-r.top / (r.height * 0.85), 0, 1);
      agenda();
    };
    addEventListener("scroll", naRolagem, { passive: true });

    const paraBase = (alvo) => { base = rolagem < 1 ? lim((alvo - rolagem) / (1 - rolagem), 0, 1) : base; agenda(); };
    const yDoPonteiro = (ev) => {
      const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
      return pt.matrixTransform(svg.getScreenCTM().inverse()).y;
    };
    let arrastando = false;
    const mover = (ev) => { if (arrastando) paraBase((yDoPonteiro(ev) - Y0) / (Y1 - Y0)); };
    pintor.addEventListener("pointerdown", (ev) => { arrastando = true; pintor.setPointerCapture(ev.pointerId); parar(); mover(ev); });
    pintor.addEventListener("pointermove", mover);
    pintor.addEventListener("pointerup", () => { arrastando = false; });
    pintor.addEventListener("pointercancel", () => { arrastando = false; });
    svg.addEventListener("pointerdown", (ev) => {
      if (ev.pointerType !== "mouse" || ev.target.closest("#pintor")) return;
      parar(); paraBase((yDoPonteiro(ev) - Y0) / (Y1 - Y0));
    });
    faixa.addEventListener("input", () => { parar(); paraBase(faixa.value / 100); });

    // entrada: o pintor desce do topo até um pouco abaixo do meio (sem isso no modo de movimento reduzido)
    let anim = 0;
    const parar = () => { cancelAnimationFrame(anim); anim = 0; };
    if (calmo) { desenha(); }
    else {
      base = 0; desenha();
      const t0 = performance.now(), dur = 2200;
      const passo = (t) => {
        const k = lim((t - t0) / dur, 0, 1), e = 1 - Math.pow(1 - k, 3);
        base = 0.4 * e; desenha();
        if (k < 1) anim = requestAnimationFrame(passo);
      };
      const io = new IntersectionObserver((ents) => {
        if (!ents.some((e) => e.isIntersecting)) return;
        io.disconnect(); setTimeout(() => { anim = requestAnimationFrame(passo); }, 250);
      }, { threshold: 0.45 });
      io.observe(svg);
    }
    naRolagem();
  }

  /* ---------- orçamento ---------- */
  const form = document.getElementById("orc");
  if (!form) return;
  const passos = [...form.querySelectorAll(".passo")];
  const andares = [...document.querySelectorAll(".andar")];
  const rotuloAndar = ["Térreo", "1º andar", "2º andar", "3º andar", "4º andar", "Cobertura: pedido pronto"];
  const ficha = document.getElementById("ficha"), voltar = document.getElementById("voltar");
  const chips = document.getElementById("chips"), seguir = document.getElementById("seguir-serv"), erro = document.getElementById("erro");
  const est = { perfil: "", perfilNome: "", servicos: new Set(), cidade: "", prazo: "" };
  let atual = 0;

  const acende = (n) => {
    andares.forEach((a) => a.classList.toggle("aceso", +a.dataset.i < n));
    document.getElementById("andar").textContent = rotuloAndar[n];
  };
  const mostraFicha = () => {
    const linhas = [["Onde", est.perfilNome], ["Serviços", [...est.servicos].map((s) => D.nomes[s] || s).join(", ")], ["Cidade", est.cidade], ["Prazo", est.prazo]]
      .filter(([, v]) => v);
    ficha.innerHTML = linhas.map(([k, v]) => `<dt>${k}</dt><dd>${v.replace(/</g, "&lt;")}</dd>`).join("");
  };
  const vai = (n, foco = true) => {
    atual = n;
    passos.forEach((p, i) => { p.hidden = i !== n; });
    voltar.hidden = n === 0;
    acende(n); mostraFicha();
    if (foco) { const h = passos[n].querySelector("h3"); h.tabIndex = -1; h.focus({ preventScroll: true }); }
  };
  const marca = (grupo, botao) => { grupo.querySelectorAll(".opc").forEach((b) => b.classList.toggle("escolhido", b === botao)); };

  passos[0].addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-perfil]"); if (!b) return;
    marca(passos[0], b);
    est.perfil = b.dataset.perfil; est.perfilNome = b.textContent.trim();
    const ordem = (D.perfis[est.perfil] || {}).ordem || [];
    const todos = [...chips.children];
    todos.forEach((c) => c.classList.toggle("sugerido", ordem.includes(c.dataset.slug)));
    [...ordem.map((s) => todos.find((c) => c.dataset.slug === s)).filter(Boolean), ...todos.filter((c) => !ordem.includes(c.dataset.slug))]
      .forEach((c) => chips.appendChild(c));
    document.getElementById("dica-serv").textContent = "Os primeiros são os que mais aparecem nesse tipo de lugar. Pode marcar mais de um.";
    vai(1);
  });
  chips.addEventListener("change", () => {
    est.servicos = new Set([...chips.querySelectorAll("input:checked")].map((i) => i.value));
    seguir.disabled = est.servicos.size === 0; mostraFicha();
  });
  seguir.addEventListener("click", () => vai(2));
  passos[2].addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-cidade]"); if (!b) return;
    marca(passos[2], b); est.cidade = b.dataset.cidade; vai(3);
  });
  passos[3].addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-prazo]"); if (!b) return;
    marca(passos[3], b); est.prazo = b.dataset.prazo; vai(4);
  });
  voltar.addEventListener("click", () => vai(Math.max(0, atual - 1)));

  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const nome = form.nome.value.trim(), obs = form.obs.value.trim();
    if (nome.length < 2) { erro.textContent = "Escreva seu nome para o Cesar saber com quem está falando."; form.nome.focus(); return; }
    erro.textContent = "";
    acende(5);
    const txt = ["Olá, Cesar! Pedido de orçamento pelo site:", `Onde: ${est.perfilNome}`,
      `Serviços: ${[...est.servicos].map((s) => D.nomes[s] || s).join(", ")}`, `Cidade: ${est.cidade}`, `Prazo: ${est.prazo}`,
      `Nome: ${nome}`, obs ? `Detalhes: ${obs}` : ""].filter(Boolean).join("\n");
    window.open(`https://wa.me/${D.zap}?text=${encodeURIComponent(txt)}`, "_blank", "noopener");
  });

  // pedir orçamento de um serviço específico (links da página e ?servico= vindo das páginas de serviço)
  const preMarca = (slug) => {
    const i = chips.querySelector(`input[value="${CSS.escape(slug)}"]`); if (!i) return;
    i.checked = true; chips.dispatchEvent(new Event("change"));
  };
  document.querySelectorAll("[data-servico]").forEach((a) => a.addEventListener("click", (ev) => {
    ev.preventDefault(); preMarca(a.dataset.servico);
    document.getElementById("orcamento").scrollIntoView({ behavior: calmo ? "auto" : "smooth" });
  }));
  const q = new URLSearchParams(location.search).get("servico");
  if (q) preMarca(q);
  vai(0, false);
})();
