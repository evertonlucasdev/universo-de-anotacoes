/* Cartões: etiquetas com o nome (e, às vezes, um detalhe) que ficam por cima do mapa nos três níveis; este arquivo guarda as funções que os três níveis usam */

/* ---------- Elementos e constantes ---------- */
const palcoDosCartoes = document.querySelector("#palco");			// Palco: é a partir dele que as coordenadas do mapa viram pixels da janela
const FOLGA_CARTAO = 4;												// Espaço (em pixels) entre o objeto e o cartão que fica embaixo dele
const RAMPA_DO_AVISO = 40;										// A partir de que distância do aviso (em pixels, na horizontal) um cartão começa a subir para não ficar embaixo dele
const MARGEM_CARTAO = 8;											// Distância mínima (em pixels) entre um cartão de dica e a borda da janela

/* ---------- Medidas ---------- */
// Função que mede o palco: onde ele está na janela e quantos pixels vale cada unidade do mapa
function medirPalco() {
	const caixa = palcoDosCartoes.getBoundingClientRect();			// Posição e tamanho do palco na janela
	return { esquerda: caixa.left, topo: caixa.top, pixelPorUnidade: caixa.width / formatoDoMapa.largura };	// Canto do palco e quantos pixels vale cada unidade do mapa
}

// Função que diz em que parte da janela os cartões podem ficar, em pixels: { esquerda, topo, direita, baixo, aviso }; "aviso" é o retângulo do aviso recebido (null se ele está escondido)
// Com a lista ao lado do mapa, só o palco; no celular, toda a janela embaixo da barra (a faixa que sobra em volta do mapa dá lugar aos nomes)
function areaDosCartoes(aviso) {
	const palco = palcoDosCartoes.getBoundingClientRect();			// O palco
	let caixaDoAviso = aviso.getBoundingClientRect();				// O aviso
	if (caixaDoAviso.width === 0) caixaDoAviso = null;				// Sem tamanho: ele (ou a tela dele) está escondido
	if (doisPaineis.matches) return { esquerda: palco.left, topo: palco.top, direita: palco.right, baixo: palco.bottom, aviso: caixaDoAviso };	// Lista e mapa lado a lado (doisPaineis vem do lista.js)
	const barra = document.querySelector("#barra");					// Barra do topo
	const estilo = getComputedStyle(barra);							// O espaço interno dela já desconta o recorte da câmera
	const deitado = !formatoDoMapa.emPe;							// Deitado, o recorte da câmera fica num dos lados (em pé, os lados são livres)
	return {
		esquerda: deitado ? parseFloat(estilo.paddingLeft) || 0 : 0,	// Lado esquerdo, fora do recorte
		topo: barra.getBoundingClientRect().bottom,					// Embaixo da barra
		direita: window.innerWidth - (deitado ? parseFloat(estilo.paddingRight) || 0 : 0),	// Lado direito, fora do recorte
		baixo: window.innerHeight - faixaDoDesfazer,				// Pé da janela, ou o alto do aviso "Desfazer" (variável do desfazer.js)
		aviso: caixaDoAviso											// O aviso
	};
}

// Função que diz até que altura da janela pode descer um cartão que ocupa de "esquerda" a "direita": até o pé da área ou, em cima do aviso, até o alto dele
// Perto do aviso o limite sobe aos poucos, para um cartão que se move (o de um planeta) deslizar em vez de pular
function limiteDeBaixo(area, esquerda, direita) {
	if (!area.aviso) return area.baixo;								// Sem aviso: o pé da área
	const distancia = Math.max(area.aviso.left - direita, esquerda - area.aviso.right, 0);	// Distância até o aviso, na horizontal (0: em cima dele)
	const parte = Math.min(1, distancia / RAMPA_DO_AVISO);			// 0 em cima do aviso, 1 longe dele
	return Math.min(area.baixo, area.aviso.top + (area.baixo - area.aviso.top) * parte);	// Entre o alto do aviso e o pé da área
}

// Função que escreve a quantidade por extenso, no singular ou no plural: textoDaQuantidade(5, "Nenhum sistema", "1 sistema", "sistemas") devolve "5 sistemas"
function textoDaQuantidade(quantidade, vazio, singular, plural) {
	if (quantidade === 0) return vazio;								// Nenhum: texto próprio ("Nenhum sistema")
	if (quantidade === 1) return singular;							// Um só: texto no singular ("1 sistema")
	return `${quantidade} ${plural}`;								// Vários: número e palavra no plural ("5 sistemas")
}

// Função que escreve o aviso curto do que não coube no mapa: textoSoNaLista(2, "sistema", "sistemas") devolve "+2 sistemas só na lista"
function textoSoNaLista(quantidade, singular, plural) {
	return `+${quantidade} ${quantidade === 1 ? singular : plural} só na lista`;	// Uma linha só, para não cobrir o mapa
}

/* ---------- Cartões ---------- */
// Função que escreve o nome (e o detalhe, se houver) dentro de um cartão, trocando o que havia antes
function preencherCartao(cartao, nome, detalhe) {
	const linhaNome = document.createElement("span");				// Linha do nome
	linhaNome.className = "cartao-nome";							// Classe para o CSS estilizar
	linhaNome.textContent = nome;									// Nome (textContent: texto seguro, nunca vira HTML)
	cartao.replaceChildren(linhaNome);								// Esvazia o cartão e coloca só o nome
	// Se há detalhe, ele vai numa segunda linha, menor
	if (detalhe) {
		const linhaDetalhe = document.createElement("span");		// Linha do detalhe
		linhaDetalhe.className = "cartao-detalhe";					// Classe para o CSS estilizar
		linhaDetalhe.textContent = detalhe;							// Detalhe (textContent: texto seguro)
		cartao.appendChild(linhaDetalhe);							// Coloca o detalhe embaixo do nome
	}
}

// Função que cria um cartão com o nome e, se houver, o detalhe; quem chama coloca o cartão numa camada e o posiciona
function criarCartao(nome, detalhe) {
	const cartao = document.createElement("div");					// Cartão
	cartao.className = "cartao";									// Classe para o CSS estilizar
	cartao.setAttribute("aria-hidden", "true");						// Leitores de tela ignoram o cartão (o objeto do mapa já tem o próprio nome acessível)
	preencherCartao(cartao, nome, detalhe);							// Escreve o texto
	return cartao;													// Devolve o cartão pronto
}

// Função que põe um cartão num ponto da janela (em pixels): o meio da borda de cima do cartão fica nesse ponto
function colocarCartao(cartao, x, y) {
	cartao.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, 0)`;	// Leva o canto do cartão até o ponto e recua metade da largura dele
}

// Função que mostra um cartão de dica embaixo de um retângulo da janela (ou em cima, se embaixo não couber), sem deixá-lo passar da borda da janela
function mostrarCartaoJuntoDe(cartao, alvo) {
	cartao.hidden = false;											// Mostra o cartão primeiro: só assim dá para medir o tamanho dele
	const meiaLargura = cartao.offsetWidth / 2;						// Metade da largura do cartão
	const altura = cartao.offsetHeight;								// Altura do cartão
	const centro = alvo.left + alvo.width / 2;						// Meio do alvo, na horizontal
	const x = Math.min(window.innerWidth - meiaLargura - MARGEM_CARTAO, Math.max(meiaLargura + MARGEM_CARTAO, centro));	// Meio do cartão, travado dentro da janela
	let y = alvo.bottom + FOLGA_CARTAO;								// Por padrão, logo embaixo do alvo
	// Se embaixo não cabe, o cartão vai para cima do alvo
	if (y + altura > window.innerHeight - MARGEM_CARTAO) {
		y = alvo.top - FOLGA_CARTAO - altura;						// Logo em cima do alvo
	}
	colocarCartao(cartao, x, y);									// Posiciona o cartão
}