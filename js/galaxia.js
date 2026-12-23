/* Monta a tela da galáxia: fundo e sistemas solares (usa fundo.js e sistemas.js; o nome vai para a barra do topo pelo navegacao.js) */

/* ---------- Estado ---------- */
let galaxiaMostrada = null;											// Galáxia que a tela da galáxia mostra (ou mostrou por último); null se ainda nenhuma

/* ---------- Desenho ---------- */
// Função que prepara a tela da galáxia recebida (ela ainda pode estar escondida; o zoom decide quando aparece)
function mostrarGalaxiaNaTela(galaxia) {
	galaxiaMostrada = galaxia;					// Guarda qual galáxia está nesta tela (a barra do topo lê o nome daqui)
	renderizarFundo(galaxia);					// Desenha as estrelas e a galáxia grande (função do fundo.js; só refaz o que mudou)
	renderizarSistemas(galaxia);				// Desenha as miniaturas dos sistemas nos braços (função do sistemas.js)
}