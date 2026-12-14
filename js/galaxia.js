/* Monta a tela da galáxia: nome no título, fundo e sistemas solares (usa fundo.js e sistemas.js) */

/* ---------- Elementos e estado ---------- */
const tituloGalaxia = document.querySelector("#titulo-galaxia");	// <h1> onde aparece o nome da galáxia
let galaxiaMostrada = null;											// Galáxia que a tela da galáxia mostra (ou mostrou por último); null se ainda nenhuma

/* ---------- Desenho ---------- */
// Função que prepara a tela da galáxia recebida (ela ainda pode estar escondida; o zoom decide quando aparece)
function mostrarGalaxiaNaTela(galaxia) {
	galaxiaMostrada = galaxia;					// Guarda qual galáxia está nesta tela
	tituloGalaxia.textContent = galaxia.nome;	// Mostra o nome da galáxia no título (textContent: texto seguro)
	renderizarFundo(galaxia);					// Desenha as estrelas e a galáxia grande (função do fundo.js; só refaz o que mudou)
	renderizarSistemas(galaxia);				// Desenha as miniaturas dos sistemas nos braços (função do sistemas.js)
}