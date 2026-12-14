/* Desenha o Universo: uma galáxia em espiral para cada galáxia salva, cada uma num ponto fixo do palco, com um cartão de vidro de nome embaixo (usa util.js, espiral.js e cartoes.js) */

/* ---------- Elementos e constantes ---------- */
const camadaGalaxias = document.querySelector("#camada-galaxias");	// <g> do SVG onde as espirais são desenhadas
const avisoUniverso = document.querySelector("#aviso-universo");	// <p> de aviso (sem galáxias ou sem posição para alguma)
const camadaCartoesUniverso = document.querySelector("#cartoes-universo");	// <div> onde ficam os cartões de vidro com o nome das galáxias
const RAIO_GALAXIA = 74;											// Raio médio de cada espiral, em unidades do mapa (1600 x 1000)
const POSICOES_UNIVERSO = [											// Pontos onde as galáxias ficam (a 1ª no centro, as outras em volta)
	{ x: 800, y: 490 },		// 1ª galáxia
	{ x: 430, y: 330 },		// 2ª galáxia
	{ x: 1170, y: 330 },	// 3ª galáxia
	{ x: 520, y: 720 },		// 4ª galáxia
	{ x: 1090, y: 700 },	// 5ª galáxia
	{ x: 230, y: 540 },		// 6ª galáxia
	{ x: 1380, y: 560 },	// 7ª galáxia
	{ x: 800, y: 190 },		// 8ª galáxia
	{ x: 800, y: 800 },		// 9ª galáxia
	{ x: 300, y: 150 },		// 10ª galáxia
	{ x: 1300, y: 150 },	// 11ª galáxia
	{ x: 1390, y: 830 },	// 12ª galáxia
	{ x: 200, y: 830 }		// 13ª galáxia
];

/* ---------- Estado ---------- */
let cartoesDoUniverso = [];											// Um registro por galáxia desenhada: id, link da galáxia, cartão, ponto e raio (serve para posicionar e destacar)

/* ---------- Desenho de uma galáxia ---------- */
// Função que monta uma galáxia em espiral: brilho, braços de estrelas e núcleo (o nome fica no cartão de vidro, que é desenhado à parte)
function criarGalaxiaSvg(galaxia, quantidadeSistemas, ponto) {
	const p = parametrosDaGalaxia(galaxia.id);							// "Jeito" desta galáxia (braços, giro, cor...), sempre o mesmo para o mesmo id
	const raio = RAIO_GALAXIA * p.tamanho;								// Tamanho desta miniatura (85% a 115% do raio médio)
	const idHalo = "halo-" + galaxia.id;								// Id do degradê do brilho (um por galáxia)
	const idNucleo = "nucleo-" + galaxia.id;							// Id do degradê do núcleo (um por galáxia)

	// Link que leva à tela da galáxia (o navegacao.js intercepta o clique para fazer o zoom; o href real serve para abrir em nova aba e para o teclado)
	const link = elementoSvg("a", { class: "galaxia-mini", href: "index.html?galaxia=" + encodeURIComponent(galaxia.id), "data-galaxia-id": galaxia.id });	// <a> do SVG: clicável e acessível pelo teclado

	// Nome acessível do link (lido por leitores de tela; o nome que se vê fica no cartão de vidro)
	link.setAttribute("aria-label", `${galaxia.nome} — ${textoDaQuantidade(quantidadeSistemas, "nenhum sistema", "1 sistema", "sistemas")}`);	// Nome da galáxia e quantidade de sistemas (setAttribute: texto seguro)

	// Degradês do brilho em volta e do núcleo
	const definicoes = elementoSvg("defs");								// <defs> guarda coisas usadas, mas não desenhadas direto
	definicoes.appendChild(criarDegrade(idHalo, p.corHalo, "0.4", "0.14"));	// Brilho colorido, suave
	definicoes.appendChild(criarDegrade(idNucleo, "#ffe8c0", "1", "0.55"));	// Núcleo quente, bem forte no centro
	link.appendChild(definicoes);										// Coloca as definições dentro do link

	// Grupo de posição: leva a galáxia até o seu ponto no palco
	const posicao = elementoSvg("g", { transform: `translate(${ponto.x} ${ponto.y})` });	// Move a origem (0,0) para o ponto
	link.appendChild(posicao);											// Coloca o grupo de posição dentro do link

	// Área invisível um pouco maior que a galáxia, para o mouse acertar com facilidade
	posicao.appendChild(elementoSvg("circle", { class: "area", r: (raio * 1.15).toFixed(1) }));	// Círculo transparente que cobre a galáxia

	// Corpo: tudo o que cresce junto no hover
	const corpo = elementoSvg("g", { class: "corpo" });					// Grupo que recebe o efeito de aumentar
	posicao.appendChild(corpo);											// Coloca o corpo dentro da posição

	// Disco da espiral (brilho, braços e núcleo), desenhado pelo espiral.js
	corpo.appendChild(criarDiscoMiniatura(p, raio, idHalo, idNucleo));	// Coloca o disco dentro do corpo

	return link;														// Devolve a galáxia pronta
}

/* ---------- Desenho de todas as galáxias ---------- */
// Função que desenha, no palco, todas as galáxias salvas
function renderizarUniverso() {
	camadaGalaxias.replaceChildren();	// Limpa a camada antes de desenhar
	camadaCartoesUniverso.replaceChildren();	// Limpa também os cartões
	cartoesDoUniverso = [];				// Esquece os cartões anteriores
	avisoUniverso.hidden = true;		// Esconde o aviso (só reaparece se for preciso)

	const galaxias = listarGalaxias();	// Todas as galáxias salvas (função do dados.js)

	// Sem galáxias, avisa onde criar a primeira e para
	if (galaxias.length === 0) {
		avisoUniverso.textContent = "Nenhuma galáxia criada ainda. Use o Cadastro para criar a primeira ou importe seu universo de anotações em Backup.";	// Texto do aviso
		avisoUniverso.hidden = false;	// Deixa o aviso visível
		return;
	}

	// A 1ª galáxia vai no 1º ponto, a 2ª no 2º ponto, e assim por diante
	galaxias.forEach((galaxia, i) => {
		const ponto = POSICOES_UNIVERSO[i];								// Ponto reservado para esta galáxia
		if (!ponto) return;												// Sem ponto sobrando, a galáxia não é desenhada
		const quantidade = listarSistemas(galaxia.id).length;			// Quantos sistemas a galáxia tem (função do dados.js)
		const link = criarGalaxiaSvg(galaxia, quantidade, ponto);		// Desenha a galáxia
		camadaGalaxias.appendChild(link);								// Coloca a galáxia no palco

		// Cartão de vidro com o nome e a quantidade de sistemas, embaixo da galáxia (clicar nele também abre a galáxia)
		const cartao = criarCartao(galaxia.nome, textoDaQuantidade(quantidade, "Nenhum sistema", "1 sistema", "sistemas"));	// Cartão com o nome e a quantidade (função do cartoes.js)
		cartao.classList.add("clicavel");								// O CSS deixa este cartão receber o mouse (mãozinha)
		cartao.setAttribute("data-galaxia-id", galaxia.id);				// Guarda qual galáxia o cartão abre (o navegacao.js lê)
		cartao.setAttribute("title", galaxia.nome);						// Dica com o nome inteiro, para nomes cortados com "…"
		camadaCartoesUniverso.appendChild(cartao);						// Coloca o cartão na camada
		const raio = RAIO_GALAXIA * parametrosDaGalaxia(galaxia.id).tamanho;	// Raio desta galáxia (o mesmo usado no desenho)
		cartoesDoUniverso.push({ id: galaxia.id, link: link, cartao: cartao, ponto: ponto, raio: raio });	// Guarda tudo para posicionar e destacar depois
	});
	posicionarCartoesDoUniverso();										// Coloca cada cartão embaixo da sua galáxia

	const semPonto = galaxias.length - POSICOES_UNIVERSO.length;		// Quantas galáxias ficaram sem ponto
	// Se faltou ponto, mostra o aviso
	if (semPonto > 0) {
		avisoUniverso.textContent = `${semPonto} galáxia(s) sem posição no Universo.`;	// Texto do aviso
		avisoUniverso.hidden = false;	// Deixa o aviso visível
	}
}

/* ---------- Cartões ---------- */
// Função que coloca cada cartão embaixo da sua galáxia (o mapa vira pixels da janela; refaz quando a janela muda de tamanho)
function posicionarCartoesDoUniverso() {
	const medida = medirPalco();										// Onde o palco está na janela e quanto vale cada unidade do mapa (função do cartoes.js)
	cartoesDoUniverso.forEach(function (c) {							// Para cada galáxia desenhada
		const x = medida.esquerda + c.ponto.x * medida.pixelPorUnidade;	// Meio da galáxia, em pixels
		const y = medida.topo + (c.ponto.y + c.raio * 1.15) * medida.pixelPorUnidade + FOLGA_CARTAO;	// Logo abaixo da área da galáxia
		colocarCartao(c.cartao, x, y);									// Põe o cartão lá (função do cartoes.js)
	});
}

// Função que destaca (ou tira o destaque de) uma galáxia e o cartão dela ao mesmo tempo
function destacarGalaxia(id, ligado) {
	const c = cartoesDoUniverso.find(function (item) { return item.id === id; });	// Registro da galáxia
	if (!c) return;														// Galáxia que não está desenhada: nada a fazer
	c.link.classList.toggle("em-destaque", ligado);						// A galáxia cresce um pouco (o CSS usa a classe)
	c.cartao.classList.toggle("em-destaque", ligado);					// O cartão fica mais claro
}

// Mouse ou teclado entrou na galáxia ou no cartão dela: os dois se destacam juntos
function aoEntrarNaGalaxia(evento) {
	const alvo = evento.target.closest("[data-galaxia-id]");			// Galáxia ou cartão sob o mouse (ou null)
	if (alvo) destacarGalaxia(alvo.getAttribute("data-galaxia-id"), true);	// Liga o destaque
}

// Mouse ou teclado saiu da galáxia ou do cartão dela: tira o destaque dos dois (a menos que só tenha passado da galáxia para o cartão dela, ou o contrário)
function aoSairDaGalaxia(evento) {
	const alvo = evento.target.closest("[data-galaxia-id]");			// Galáxia ou cartão que ficou para trás (ou null)
	if (!alvo) return;													// Não era uma galáxia nem um cartão: ignora
	const id = alvo.getAttribute("data-galaxia-id");					// Qual galáxia era
	const destino = evento.relatedTarget instanceof Element ? evento.relatedTarget.closest("[data-galaxia-id]") : null;	// Galáxia ou cartão para onde o mouse (ou o foco) foi (ou null)
	if (destino && destino.getAttribute("data-galaxia-id") === id) return;	// Continua na mesma galáxia (ou no cartão dela): mantém o destaque
	destacarGalaxia(id, false);											// Saiu de verdade: desliga o destaque
}

// Os mesmos ouvintes nas duas camadas (a das galáxias e a dos cartões)
[camadaGalaxias, camadaCartoesUniverso].forEach(function (camada) {
	camada.addEventListener("pointerover", aoEntrarNaGalaxia);			// Mouse entrou
	camada.addEventListener("pointerout", aoSairDaGalaxia);				// Mouse saiu
	camada.addEventListener("focusin", aoEntrarNaGalaxia);				// Teclado chegou
	camada.addEventListener("focusout", aoSairDaGalaxia);				// Teclado saiu
});

// O desenho é feito pelo navegacao.js, que chama renderizarUniverso() ao abrir a página