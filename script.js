const URL_APPS_SCRIPT = "https://script.google.com/macros/s/AKfycbw4Z5a2Dwn9suqC8i_iWAiJB6J8YY-Vn7p-UuZqeBxVmiTPk-H6ale0CjaoqFP3Wh3e/exec";
// ↑ Cole aqui a URL do seu Google Apps Script.
// Vazia = MODO TESTE: os dados aparecem no console (F12) e o sucesso é exibido.

/* =========================================================
   ELEMENTOS DA PÁGINA
   ========================================================= */
const form          = document.getElementById("form-lead");
const areaForm      = document.getElementById("form-area");
const campoNome     = document.getElementById("nome");
const campoEmail    = document.getElementById("email");
const campoZap      = document.getElementById("whatsapp");
const campoArmadilha = document.getElementById("contato-extra"); // honeypot
const campoSoma     = document.getElementById("soma");
const textoSoma     = document.getElementById("soma-texto");
const campoAceite   = document.getElementById("aceite");
const caixaErros    = document.getElementById("erros");
const botao         = document.getElementById("botao-enviar");
const caixaSucesso  = document.getElementById("sucesso");

let enviando = false;      // evita clique duplo durante o envio
let somaA = 0;             // primeiro número do captcha
let somaB = 0;             // segundo número do captcha

/* =========================================================
   RODAPÉ: ano automático
   ========================================================= */
document.getElementById("ano").textContent = new Date().getFullYear();

/* =========================================================
   CAPTCHA DE SOMA: dois números sorteados de 1 a 9
   ========================================================= */
function sortear() {
  return Math.floor(Math.random() * 9) + 1; // 1 a 9
}

function novoDesafio() {
  somaA = sortear();
  somaB = sortear();
  textoSoma.textContent = somaA + " + " + somaB;
  campoSoma.value = "";
}

novoDesafio(); // sorteia assim que a página carrega

/* =========================================================
   MÁSCARA DO WHATSAPP: (00) 00000-0000
   ========================================================= */
function aplicarMascara(valor) {
  let d = valor.replace(/\D/g, "");

  // Se colar um número com +55 na frente, remove o 55
  if (d.length > 11 && d.startsWith("55")) d = d.slice(2);

  d = d.slice(0, 11); // no máximo 11 dígitos (DDD + 9 dígitos)

  if (d.length === 0) return "";
  if (d.length <= 2)  return "(" + d;
  if (d.length <= 7)  return "(" + d.slice(0, 2) + ") " + d.slice(2);
  return "(" + d.slice(0, 2) + ") " + d.slice(2, 7) + "-" + d.slice(7);
}

campoZap.addEventListener("input", () => {
  campoZap.value = aplicarMascara(campoZap.value);
});

/* =========================================================
   MENSAGENS DE ERRO (aparecem acima do botão)
   ========================================================= */
function limparErros() {
  caixaErros.textContent = "";
  form.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
}

// lista = [{ msg: "texto", campos: [elemento, ...] }, ...]
function mostrarErros(lista) {
  caixaErros.textContent = "";

  const titulo = document.createElement("strong");
  titulo.textContent = lista.length > 1 ? "Ops! Ajuste estes pontos:" : "Ops! Ajuste este ponto:";

  const ul = document.createElement("ul");
  lista.forEach((erro) => {
    const li = document.createElement("li");
    li.textContent = erro.msg;
    ul.appendChild(li);
    // marca os campos com problema (fica com borda vinho)
    (erro.campos || []).forEach((campo) => campo.setAttribute("aria-invalid", "true"));
  });

  caixaErros.append(titulo, ul);

  // leva o foco ao primeiro campo com problema
  const primeiro = lista.find((e) => e.campos && e.campos.length);
  if (primeiro) primeiro.campos[0].focus();
}

/* =========================================================
   SUCESSO: esconde o formulário e mostra o botão de download
   ========================================================= */
function mostrarSucesso() {
  areaForm.hidden = true;
  caixaSucesso.hidden = false;
  caixaSucesso.focus(); // leitores de tela anunciam a mensagem
}

/* =========================================================
   ENVIO DO FORMULÁRIO
   ========================================================= */
form.addEventListener("submit", async (evento) => {
  evento.preventDefault(); // não deixa a página recarregar
  if (enviando) return;

  limparErros();

  // HONEYPOT: se o campo escondido veio preenchido, é robô.
  // Finge sucesso e NÃO envia nada.
  if (campoArmadilha.value.trim() !== "") {
    mostrarSucesso();
    return;
  }

  // Valores digitados (nomes exatamente como o Apps Script espera)
  const nome     = campoNome.value.trim();
  const email    = campoEmail.value.trim().toLowerCase();
  const whatsapp = campoZap.value.trim();
  const digitosZap = whatsapp.replace(/\D/g, "");

  /* ---------- Validações ---------- */
  const erros = [];
  const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  if (nome.length < 2) {
    erros.push({ msg: "Conta pra gente seu nome (mínimo 2 letras).", campos: [campoNome] });
  }

  // Precisa de pelo menos e-mail OU WhatsApp
  if (email === "" && digitosZap === "") {
    erros.push({ msg: "Preencha pelo menos o e-mail ou o WhatsApp.", campos: [campoEmail, campoZap] });
  }

  if (email !== "" && !emailValido.test(email)) {
    erros.push({ msg: "Esse e-mail parece incompleto. Exemplo: voce@email.com.", campos: [campoEmail] });
  }

  if (digitosZap !== "" && digitosZap.length !== 11) {
    erros.push({ msg: "Digite o WhatsApp completo, com DDD: (00) 00000-0000.", campos: [campoZap] });
  }

  // Captcha: confere a soma
  const resposta = campoSoma.value.trim();
  if (resposta === "") {
    erros.push({ msg: "Resolva a soma anti-robô antes de enviar.", campos: [campoSoma] });
  } else if (Number(resposta) !== somaA + somaB) {
    erros.push({ msg: "A soma está errada. Os números mudaram, tente de novo.", campos: [campoSoma] });
    novoDesafio(); // sorteia outros números
  }

  if (!campoAceite.checked) {
    erros.push({ msg: "Marque a caixinha de aceite para continuar.", campos: [campoAceite] });
  }

  if (erros.length > 0) {
    mostrarErros(erros);
    return;
  }

  /* ---------- Envio ---------- */
  enviando = true;
  const textoOriginal = botao.textContent;
  botao.disabled = true;
  botao.textContent = "Enviando...";

  try {
    if (URL_APPS_SCRIPT === "") {
      // MODO TESTE: só mostra os dados no console e simula o envio
      console.log("[MODO TESTE] Lead capturado:", { nome, email, whatsapp });
      await new Promise((resolver) => setTimeout(resolver, 700));
    } else {
      // MODO REAL: envia para o Google Apps Script
      await fetch(URL_APPS_SCRIPT, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ nome, email, whatsapp })
      });
    }

    mostrarSucesso();
  } catch (erro) {
    // Falha de rede: reabilita o botão para tentar de novo
    console.error("Erro ao enviar:", erro);
    mostrarErros([{ msg: "Não deu pra enviar agora. Confira sua internet e tente de novo." }]);
    botao.disabled = false;
    botao.textContent = textoOriginal;
  } finally {
    enviando = false;
  }
});