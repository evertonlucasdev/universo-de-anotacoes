/* Desenha o fundo da tela da galáxia (estrelas da janela inteira e a galáxia grande) e o da tela do Sistema (usa util.js, ceu.js, espiral.js e galaxia-grande.js; quem chama é o galaxia.js ou o sistema.js) */

/* ---------- Elementos ---------- */
const canvasEstrelas = document.querySelector("#estrelas");			// <canvas> que cobre a janela inteira, com as estrelas e a poeira de fundo
const canvasGalaxia = document.querySelector("#galaxia-grande");	// <canvas> do palco, com a galáxia grande
const canvasFundoSistema = document.querySelector("#fundo-sistema");	// <canvas> que cobre a janela inteira, com as estrelas e a poeira da tela do Sistema

/* ---------- Desenho do fundo ---------- */
// Guardam o que já está desenhado, para não refazer o trabalho à toa (a galáxia grande leva uns 250 ms para ser desenhada)
let chaveDaGalaxiaGrande = "";	// Galáxia e formato do mapa (em pé ou deitado) do disco grande que já está desenhado no canvas
let chaveDasEstrelas = "";		// Galáxia e tamanho de janela das estrelas da galáxia que já estão desenhadas
let chaveDoFundoSistema = "";	// Sistema e tamanho de janela das estrelas do sistema que já estão desenhadas

// Função que desenha o fundo da galáxia recebida: estrelas da janela e a galáxia grande (só refaz o que mudou)
function renderizarFundo(galaxia) {	// Desenha o fundo todo
	const chave = galaxia.id + "|" + window.innerWidth + "x" + window.innerHeight + "|" + window.devicePixelRatio;	// Tudo o que, se mudar, obriga a redesenhar as estrelas
	// Se a galáxia ou o tamanho da janela mudou, redesenha as estrelas
	if (chave !== chaveDasEstrelas) {	// Se as estrelas desenhadas não servem mais
		desenharEstrelas(canvasEstrelas, numeroDoId(galaxia.id));		// Estrelas de fundo (com a semente da galáxia, para ficarem sempre iguais)
		chaveDasEstrelas = chave;										// Anota o que foi desenhado
	}
	const chaveDoDisco = galaxia.id + "|" + formatoDoMapa.largura + "|" + densidadeDaGalaxiaGrande();	// Tudo o que, se mudar, obriga a redesenhar o disco
	// Se o disco grande é de outra galáxia (ou do mapa em outro formato ou nitidez), desenha o disco desta
	if (chaveDoDisco !== chaveDaGalaxiaGrande) {	// Se o disco desenhado não serve
		const p = parametrosDaGalaxia(galaxia.id);						// "Jeito" da galáxia (o mesmo da miniatura do Universo)
		desenharGalaxiaGrande(canvasGalaxia, p, geometriaDaGalaxia(p));	// Desenha a galáxia grande (função do galaxia-grande.js)
		chaveDaGalaxiaGrande = chaveDoDisco;							// Anota de qual galáxia é o disco desenhado
	}
}

// Função que desenha o fundo da tela do Sistema recebido: estrelas e poeira da janela (só refaz se o sistema ou o tamanho da janela mudou)
function renderizarFundoDoSistema(sistema) {	// Desenha o fundo do sistema
	const chave = sistema.id + "|" + window.innerWidth + "x" + window.innerHeight + "|" + window.devicePixelRatio;	// Tudo o que, se mudar, obriga a redesenhar
	// Se o sistema ou o tamanho da janela mudou, redesenha
	if (chave !== chaveDoFundoSistema) {	// Se o desenho atual não serve mais
		desenharEstrelas(canvasFundoSistema, numeroDoId(sistema.id) + 5);	// Estrelas de fundo (semente própria do sistema; o +5 evita repetir o céu da galáxia)
		chaveDoFundoSistema = chave;									// Anota o que foi desenhado
	}
}

// Quando a janela muda de tamanho, refaz só as estrelas (a galáxia grande tem tamanho fixo; se o celular girou, quem redesenha tudo é o navegacao.js)
window.addEventListener("resize", function () {	// Quando a janela muda de tamanho
	// Modo Lista: o mapa está escondido (no celular, a janela muda de tamanho toda vez que a barra de endereço some ao rolar a lista); ele é redesenhado quando aparecer
	if (!mapaVisivel()) {	// mapaVisivel vem do lista.js
		mapaAtrasado = true;	// Anota que o mapa ficou para trás (variável do lista.js)
		return;
	}
	if (galaxiaMostrada) renderizarFundo(galaxiaMostrada);				// Se já há uma galáxia mostrada (variável do galaxia.js), redesenha o que mudou
	if (sistemaMostrado) renderizarFundoDoSistema(sistemaMostrado);		// O mesmo para o sistema mostrado (variável do sistema.js)
});