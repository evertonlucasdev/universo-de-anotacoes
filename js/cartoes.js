/* Cartões de vidro: etiquetas com o nome (e, às vezes, um detalhe) que ficam por cima do mapa nos três níveis; este arquivo guarda as funções que os três níveis usam */

/* ---------- Elementos e constantes ---------- */
const palcoDosCartoes = document.querySelector("#palco");			// Palco 16:10: é a partir dele que as coordenadas do mapa viram pixels da janela
const FOLGA_CARTAO = 4;												// Espaço (em pixels) entre o objeto e o cartão que fica embaixo dele
const MARGEM_CARTAO = 8;											// Distância mínima (em pixels) entre um cartão de dica e a borda da janela

/* ---------- Medidas ---------- */
// Função que mede o palco: onde ele está na janela e quantos pixels vale cada unidade do mapa (1600 x 1000)
function medirPalco() {
	const caixa = palcoDosCartoes.getBoundingClientRect();			// Posição e tamanho do palco na janela
	return { esquerda: caixa.left, topo: caixa.top, pixelPorUnidade: caixa.width / LARGURA_MAPA };	// Canto do palco e quantos pixels vale cada unidade do mapa
}

// Função que escreve a quantidade por extenso, no singular ou no plural: textoDaQuantidade(5, "Nenhum sistema", "1 sistema", "sistemas") devolve "5 sistemas"
function textoDaQuantidade(quantidade, vazio, singular, plural) {
	if (quantidade === 0) return vazio;								// Nenhum: texto próprio ("Nenhum sistema")
	if (quantidade === 1) return singular;							// Um só: texto no singular ("1 sistema")
	return `${quantidade} ${plural}`;								// Vários: número e palavra no plural ("5 sistemas")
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

// Função que cria um cartão de vidro com o nome e, se houver, o detalhe; quem chama coloca o cartão numa camada e o posiciona
function criarCartao(nome, detalhe) {
	const cartao = document.createElement("div");					// Cartão
	cartao.className = "cartao vidro";								// "vidro" dá o visual (o mesmo dos painéis); "cartao" dá o tamanho e a posição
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