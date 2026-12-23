/* Funções de apoio compartilhadas pelas telas (desenho em SVG e sorteios previsíveis) */

/* ---------- Constantes ---------- */
const NAMESPACE_SVG = "http://www.w3.org/2000/svg";	// Namespace do SVG (necessário para criar elementos SVG pelo JS)

/* ---------- Funções ---------- */
// Função que transforma um texto (o id) em um número sempre igual para o mesmo texto
function numeroDoId(id) {
	let numero = 7;	// Valor inicial da conta
	// Passa por cada caractere do id misturando-o no número
	for (const letra of id) {
		numero = (numero * 31 + letra.charCodeAt(0)) % 4294967296;	// Multiplica, soma o código da letra e mantém o resultado dentro de 32 bits
	}
	return numero;	// Devolve o número final
}

// Função que cria um "sorteador" previsível: com a mesma semente, devolve sempre a mesma sequência de números entre 0 e 1
function criarSorteador(semente) {
	let estado = semente;	// Guarda o número atual da sequência
	// Cada chamada da função devolvida dá o próximo número da sequência
	return function () {
		estado = (estado * 1664525 + 1013904223) % 4294967296;	// Fórmula clássica de gerador congruencial linear
		return estado / 4294967296;								// Converte para um número entre 0 e 1
	};
}

// Função que cria um elemento SVG já com seus atributos
function elementoSvg(tag, atributos = {}) {
	const elemento = document.createElementNS(NAMESPACE_SVG, tag);	// Cria o elemento SVG (ex.: circle, ellipse, g)
	// Para cada par nome/valor da lista de atributos
	for (const [nome, valor] of Object.entries(atributos)) {
		elemento.setAttribute(nome, valor);	// Coloca o atributo no elemento
	}
	return elemento;	// Devolve o elemento pronto
}

// Função que cria um degradê circular: cor no centro, um pouco mais fraca no meio e transparente na borda
function criarDegrade(id, cor, opacidadeCentro, opacidadeMeio) {
	const degrade = elementoSvg("radialGradient", { id: id });	// Degradê circular com o id recebido
	degrade.appendChild(elementoSvg("stop", { offset: "0", "stop-color": cor, "stop-opacity": opacidadeCentro }));	// Centro: opacidade mais forte
	degrade.appendChild(elementoSvg("stop", { offset: "0.5", "stop-color": cor, "stop-opacity": opacidadeMeio }));	// Meio: opacidade intermediária
	degrade.appendChild(elementoSvg("stop", { offset: "1", "stop-color": cor, "stop-opacity": "0" }));				// Borda: totalmente transparente
	return degrade;	// Devolve o degradê pronto
}

// Função que cria um gerador de "ruído suave" (manchas orgânicas e irregulares) previsível: dado (x, y), devolve um número entre 0 e 1
// Quanto maior a quantidade de camadas (oitavas), mais detalhes finos a mancha tem
function criarRuido(semente) {
	// Número fixo (entre 0 e 1) para cada cruzamento inteiro da grade, calculado misturando os bits da posição com a semente
	function valorDoPonto(ix, iy) {
		let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(semente | 0, 2246822519);	// Mistura os três números
		h = Math.imul(h ^ (h >>> 13), 1274126177);					// Embaralha os bits
		h = h ^ (h >>> 16);											// Embaralha mais uma vez
		return (h >>> 0) / 4294967296;								// Converte para um número entre 0 e 1
	}
	// Curva que suaviza a passagem de um cruzamento da grade para o outro
	function suavizar(t) {
		return t * t * (3 - 2 * t);									// Começa e termina devagar
	}
	// Ruído de uma única camada: mistura os valores dos 4 cruzamentos da grade em volta do ponto
	function umaCamada(x, y) {
		const ix = Math.floor(x);									// Cruzamento da grade à esquerda
		const iy = Math.floor(y);									// Cruzamento da grade acima
		const fx = suavizar(x - ix);								// Quanto o ponto avançou para a direita (0 a 1, suavizado)
		const fy = suavizar(y - iy);								// Quanto o ponto avançou para baixo (0 a 1, suavizado)
		const a = valorDoPonto(ix, iy);								// Valor do cruzamento de cima à esquerda
		const b = valorDoPonto(ix + 1, iy);							// Valor do cruzamento de cima à direita
		const c = valorDoPonto(ix, iy + 1);							// Valor do cruzamento de baixo à esquerda
		const d = valorDoPonto(ix + 1, iy + 1);						// Valor do cruzamento de baixo à direita
		return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;	// Mistura os quatro valores
	}
	// Função devolvida: soma várias camadas, cada uma com manchas menores e mais fracas que a anterior
	return function (x, y, oitavas) {
		let soma = 0;												// Soma das camadas
		let amplitude = 0.5;										// Força da camada atual
		let total = 0;												// Soma das forças, para voltar a um número entre 0 e 1
		for (let i = 0; i < oitavas; i++) {
			soma += umaCamada(x, y) * amplitude;					// Acrescenta a camada atual
			total += amplitude;										// Guarda a força usada
			x = x * 2.03 + 17.1;									// Próxima camada: manchas com metade do tamanho
			y = y * 2.03 + 9.7;										// (os números "quebrados" evitam padrões repetidos)
			amplitude *= 0.5;										// Próxima camada: metade da força
		}
		return soma / total;										// Resultado entre 0 e 1
	};
}

// Função que prepara um canvas com nitidez para telas de alta densidade e devolve o "pincel" (contexto 2D)
// "densidade" é quantos pixels reais vale cada pixel da página; sem ela, usa a da tela (limitada a 2 para não pesar)
function prepararCanvas(canvas, largura, altura, densidade = Math.min(window.devicePixelRatio || 1, 2)) {
	canvas.width = Math.round(largura * densidade);					// Largura real do canvas, em pixels
	canvas.height = Math.round(altura * densidade);					// Altura real do canvas, em pixels
	const pincel = canvas.getContext("2d");							// Pincel para desenhar no canvas
	pincel.setTransform(densidade, 0, 0, densidade, 0, 0);			// Faz o pincel trabalhar em pixels da página, não em pixels reais
	pincel.clearRect(0, 0, largura, altura);						// Limpa o que já estava desenhado
	return pincel;													// Devolve o pincel pronto
}

// Função que transforma uma cor "#rrggbb" em três números [vermelho, verde, azul]
function hexParaRgb(hex) {
	return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];	// Lê cada par de letras como número em base 16
}

// Função que desenha uma mancha de luz suave: forte no centro e sumindo até a borda
function mancha(pincel, x, y, raio, rgb, alfa) {
	const degrade = pincel.createRadialGradient(x, y, 0, x, y, raio);	// Degradê circular com centro em (x, y)
	degrade.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alfa})`);			// Centro: cor com a força pedida
	degrade.addColorStop(0.45, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alfa * 0.3})`);	// Meio: bem mais fraca
	degrade.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);				// Borda: transparente
	pincel.fillStyle = degrade;											// Usa o degradê como cor de preenchimento
	pincel.beginPath();													// Começa um novo desenho
	pincel.arc(x, y, raio, 0, 2 * Math.PI);								// Círculo do tamanho da mancha
	pincel.fill();														// Preenche o círculo
}

// Função que desenha uma estrelinha: um ponto pequeno e nítido
function ponto(pincel, x, y, raio, rgb, alfa) {
	pincel.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alfa})`;	// Cor da estrelinha com a transparência pedida
	pincel.beginPath();													// Começa um novo desenho
	pincel.arc(x, y, raio, 0, 2 * Math.PI);								// Círculo pequeno
	pincel.fill();														// Preenche o círculo
}