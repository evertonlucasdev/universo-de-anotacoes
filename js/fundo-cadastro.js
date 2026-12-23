/* Desenha o fundo da página de Cadastro: um céu de nuvens e estrelas gerado por script, no lugar de uma imagem (usa util.js e ceu.js) */

/* ---------- Elementos e constantes ---------- */
const canvasFundoCadastro = document.querySelector("#fundo-cadastro");	// <canvas> que cobre a janela inteira, atrás do painel
const SEMENTE_CADASTRO = numeroDoId("cadastro");						// Semente fixa: o céu do Cadastro é sempre o mesmo, a cada visita (função do util.js)
let temporizadorCadastro = null;										// Relógio que espera a janela parar de mudar de tamanho

/* ---------- Desenho ---------- */
// Função que desenha o céu do Cadastro no tamanho atual da janela
function desenharFundoCadastro() {
	if (getComputedStyle(canvasFundoCadastro).display === "none") return;	// Céu escondido pelo CSS (a anotação no celular, toda em superfície sólida): não gasta tempo desenhando; se a janela alargar, o "resize" abaixo desenha
	desenharEstrelas(canvasFundoCadastro, SEMENTE_CADASTRO);			// Nuvens e estrelas (função do ceu.js)
}
desenharFundoCadastro();												// Desenha assim que a página abre

// Quando a janela muda de tamanho, redesenha o céu (esperando 120 ms de calma, para não desenhar a cada pixel arrastado)
window.addEventListener("resize", function () {							// Evento disparado ao redimensionar a janela
	clearTimeout(temporizadorCadastro);									// Cancela a espera anterior
	temporizadorCadastro = setTimeout(desenharFundoCadastro, 120);		// Começa uma nova espera
});