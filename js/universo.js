/* Desenha o Universo: uma galáxia em espiral para cada galáxia salva, cada uma num ponto fixo do palco, com um cartão de nome embaixo (usa util.js, espiral.js e cartoes.js) */

/* ---------- Elementos e constantes ---------- */
const camadaGalaxias = document.querySelector("#camada-galaxias");	// <g> do SVG onde as espirais são desenhadas
const avisoUniverso = document.querySelector("#aviso-universo");	// <p> de aviso (sem galáxias ou sem posição para alguma)
const camadaCartoesUniverso = document.querySelector("#cartoes-universo");	// <div> onde ficam os cartões com o nome das galáxias
const RAIO_GALAXIA = 74;											// Raio médio de cada espiral, em unidades do mapa
const RAIO_GALAXIA_EM_PE = 110;										// O mesmo com a tela em pé, enquanto há poucas galáxias: cada uma tem uma faixa da tela só para ela
const RAIO_GALAXIA_EM_PE_CHEIO = 60;								// O mesmo com a tela em pé e muitas galáxias: menores, para os nomes caberem
const GALAXIAS_FOLGADAS_EM_PE = 5;									// Até quantas galáxias a tela em pé é considerada folgada
const ALTURA_DO_CARTAO = 48;										// Altura (em pixels) reservada para um cartão, nas contas de quem é vizinho de quem
const LARGURA_MAXIMA_DO_CARTAO = 220;								// Largura máxima (em pixels) de um cartão do Universo (a mesma do app.css)
const LARGURA_MINIMA_DO_CARTAO = 72;								// Largura (em pixels) abaixo da qual um cartão nunca encolhe
const POSICOES_UNIVERSO = [											// Pontos onde as galáxias ficam (a 1ª no centro, as outras em volta), com o mapa deitado (1600 x 1000)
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
const POSICOES_UNIVERSO_EM_PE = [									// Os mesmos pontos com a tela em pé (1000 x 1600): cinco fileiras; as cinco primeiras galáxias usam fileiras alternadas, para ficarem bem separadas
	{ x: 500, y: 720 },		// 1ª galáxia: no meio
	{ x: 760, y: 190 },		// 2ª galáxia: no alto, à direita
	{ x: 245, y: 1260 },	// 3ª galáxia: embaixo, à esquerda
	{ x: 235, y: 180 },		// 4ª galáxia: no alto, à esquerda
	{ x: 765, y: 1270 },	// 5ª galáxia: embaixo, à direita
	{ x: 330, y: 445 },		// 6ª galáxia
	{ x: 670, y: 995 },		// 7ª galáxia
	{ x: 670, y: 455 },		// 8ª galáxia
	{ x: 330, y: 985 },		// 9ª galáxia
	{ x: 185, y: 710 },		// 10ª galáxia
	{ x: 815, y: 730 },		// 11ª galáxia
	{ x: 500, y: 170 },		// 12ª galáxia
	{ x: 500, y: 1280 }		// 13ª galáxia
];

/* ---------- Estado ---------- */
let cartoesDoUniverso = [];											// Um registro por galáxia desenhada: id, link da galáxia, cartão, ponto e raio (serve para posicionar e destacar)

/* ---------- Formato do mapa ---------- */
// Função que devolve os pontos das galáxias no formato de agora do mapa (em pé ou deitado); as duas listas têm o mesmo tamanho
function posicoesDoUniverso() {
	return formatoDoMapa.emPe ? POSICOES_UNIVERSO_EM_PE : POSICOES_UNIVERSO;	// Pontos do formato de agora (formatoDoMapa vem do espiral.js)
}

// Função que devolve o raio médio das miniaturas no formato de agora do mapa
function raioMedioDasGalaxias() {
	if (!formatoDoMapa.emPe) return RAIO_GALAXIA;						// Deitado: sempre o mesmo
	return listarGalaxias().length <= GALAXIAS_FOLGADAS_EM_PE ? RAIO_GALAXIA_EM_PE : RAIO_GALAXIA_EM_PE_CHEIO;	// Em pé: maior enquanto há poucas
}

/* ---------- Desenho de uma galáxia ---------- */
// Função que monta uma galáxia em espiral: brilho, braços de estrelas e núcleo (o nome fica no cartão, que é desenhado à parte)
function criarGalaxiaSvg(galaxia, quantidadeSistemas, ponto, raioMedio) {
	const p = parametrosDaGalaxia(galaxia.id);							// "Jeito" desta galáxia (braços, giro, cor...), sempre o mesmo para o mesmo id
	const raio = raioMedio * p.tamanho;									// Tamanho desta miniatura (85% a 115% do raio médio)
	const idHalo = "halo-" + galaxia.id;								// Id do degradê do brilho (um por galáxia)
	const idNucleo = "nucleo-" + galaxia.id;							// Id do degradê do núcleo (um por galáxia)

	// Link que leva à tela da galáxia (o navegacao.js intercepta o clique para fazer o zoom; o href real serve para abrir em nova aba e para o teclado)
	const link = elementoSvg("a", { class: "galaxia-mini", href: "index.html?galaxia=" + encodeURIComponent(galaxia.id), "data-galaxia-id": galaxia.id });	// <a> do SVG: clicável e acessível pelo teclado

	// Nome acessível do link (lido por leitores de tela; o nome que se vê fica no cartão)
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

	// Sem galáxias: aviso com os botões que resolvem (os mesmos da lista vazia) e para
	if (galaxias.length === 0) {
		preencherAviso(avisoUniverso, "Nenhuma galáxia criada ainda.", [	// Frase e botões (função do lista.js)
			{ texto: "Criar a primeira galáxia", acao: "nova-galaxia", principal: true },	// Abre a janelinha do nome (edicao.js)
			{ texto: "Importar um backup", endereco: "backup.html" }		// Trazer de outro aparelho
		]);
		return;
	}

	const pontos = posicoesDoUniverso();								// Pontos do formato de agora do mapa (em pé ou deitado)
	const raioMedio = raioMedioDasGalaxias();							// Tamanho médio das miniaturas nesse formato
	camadaCartoesUniverso.classList.toggle("folgada", formatoDoMapa.emPe && galaxias.length <= GALAXIAS_FOLGADAS_EM_PE);	// Em pé e com poucas galáxias, o CSS deixa os nomes longos quebrarem em duas linhas

	// A 1ª galáxia vai no 1º ponto, a 2ª no 2º ponto, e assim por diante
	galaxias.forEach((galaxia, i) => {
		const ponto = pontos[i];										// Ponto reservado para esta galáxia
		if (!ponto) return;												// Sem ponto sobrando, a galáxia não é desenhada
		const quantidade = listarSistemas(galaxia.id).length;			// Quantos sistemas a galáxia tem (função do dados.js)
		const link = criarGalaxiaSvg(galaxia, quantidade, ponto, raioMedio);	// Desenha a galáxia
		camadaGalaxias.appendChild(link);								// Coloca a galáxia no palco

		// Cartão com o nome e a quantidade de sistemas, embaixo da galáxia (clicar nele também abre a galáxia)
		const cartao = criarCartao(galaxia.nome, textoDaQuantidade(quantidade, "Nenhum sistema", "1 sistema", "sistemas"));	// Cartão com o nome e a quantidade (função do cartoes.js)
		cartao.classList.add("clicavel");								// O CSS deixa este cartão receber o mouse (mãozinha)
		cartao.setAttribute("data-galaxia-id", galaxia.id);				// Guarda qual galáxia o cartão abre (o navegacao.js lê)
		cartao.setAttribute("title", galaxia.nome);						// Dica com o nome inteiro, para nomes cortados com "…"
		camadaCartoesUniverso.appendChild(cartao);						// Coloca o cartão na camada
		const raio = raioMedio * parametrosDaGalaxia(galaxia.id).tamanho;	// Raio desta galáxia (o mesmo usado no desenho)
		cartoesDoUniverso.push({ id: galaxia.id, link: link, cartao: cartao, ponto: ponto, raio: raio });	// Guarda tudo para posicionar e destacar depois
	});
	posicionarCartoesDoUniverso();										// Coloca cada cartão embaixo da sua galáxia

	const semPonto = galaxias.length - pontos.length;		// Quantas galáxias ficaram sem ponto
	// Se faltou ponto, mostra o aviso
	if (semPonto > 0) {
		avisoUniverso.textContent = textoSoNaLista(semPonto, "galáxia", "galáxias");	// Texto do aviso (função do cartoes.js)
		avisoUniverso.hidden = false;	// Deixa o aviso visível
	}
}

/* ---------- Cartões ---------- */
// Função que diz até que largura (em pixels) o cartão "c" pode ter sem sair da tela, sem encostar no cartão de outra galáxia e sem cobrir outra galáxia; "lugares" tem o meio de cada galáxia, o raio dela e o alto do cartão, em pixels; "area" é a parte da janela onde os cartões podem ficar
function larguraLivreDoCartao(c, lugares, area) {
	let metade = Math.min(LARGURA_MAXIMA_DO_CARTAO / 2, c.x - area.esquerda - MARGEM_CARTAO, area.direita - MARGEM_CARTAO - c.x);	// Metade da largura: o cartão fica centralizado na galáxia
	lugares.forEach(function (outro) {									// Para cada outra galáxia
		if (outro === c) return;										// Ela mesma não conta
		const distancia = Math.abs(outro.x - c.x);						// Distância entre as duas, na horizontal
		// Cartões na mesma altura: cada um fica com metade do espaço entre eles
		if (Math.abs(outro.alto - c.alto) < ALTURA_DO_CARTAO + FOLGA_CARTAO) metade = Math.min(metade, distancia / 2 - FOLGA_CARTAO);
		// A outra galáxia está na altura deste cartão: ele para antes dela (alguns pixels do brilho da borda podem ficar cobertos)
		const naAltura = outro.y + outro.raio > c.alto + 6 && outro.y - outro.raio < c.alto + ALTURA_DO_CARTAO - 6;	// O disco dela cruza a faixa do cartão
		if (naAltura) metade = Math.min(metade, distancia - outro.raio - FOLGA_CARTAO);	// Para na borda do disco
	});
	return Math.max(LARGURA_MINIMA_DO_CARTAO, Math.floor(metade * 2));	// Largura inteira, nunca abaixo do mínimo
}

// Função que coloca cada cartão embaixo da sua galáxia (o mapa vira pixels da janela; refaz quando a janela muda de tamanho)
function posicionarCartoesDoUniverso() {
	if (cenaUniverso.hidden) return;									// Tela escondida: os cartões não têm tamanho para medir (ao aparecer, o navegacao.js chama de novo; a variável cenaUniverso é dele)
	const medida = medirPalco();										// Onde o palco está na janela e quanto vale cada unidade do mapa (função do cartoes.js)
	const area = areaDosCartoes(avisoUniverso);							// Parte da janela onde os cartões podem ficar (função do cartoes.js)
	// Onde está cada galáxia e o alto do cartão dela, em pixels da janela
	const lugares = cartoesDoUniverso.map(function (c) {
		return {
			cartao: c.cartao,											// O cartão
			x: medida.esquerda + c.ponto.x * medida.pixelPorUnidade,	// Meio da galáxia, na horizontal
			y: medida.topo + c.ponto.y * medida.pixelPorUnidade,		// Meio da galáxia, na vertical
			raio: c.raio * medida.pixelPorUnidade,						// Raio da galáxia
			alto: medida.topo + (c.ponto.y + c.raio * 1.15) * medida.pixelPorUnidade + FOLGA_CARTAO	// Alto do cartão: logo abaixo da área da galáxia
		};
	});
	lugares.forEach(function (c) {										// Para cada galáxia desenhada
		c.cartao.style.maxWidth = larguraLivreDoCartao(c, lugares, area) + "px";	// Largura máxima que cabe ali (nomes maiores terminam com "…")
	});
	// Só depois de acertar todas as larguras é que as alturas são lidas (ler e escrever alternado obrigaria o navegador a refazer as contas a cada cartão)
	const medidas = lugares.map(function (c) { return { meia: c.cartao.offsetWidth / 2, altura: c.cartao.offsetHeight }; });	// Metade da largura e altura de cada cartão
	lugares.forEach(function (c, i) {									// Para cada galáxia, de novo
		const pe = limiteDeBaixo(area, c.x - medidas[i].meia, c.x + medidas[i].meia) - MARGEM_CARTAO;	// Até onde ele pode descer (função do cartoes.js)
		colocarCartao(c.cartao, c.x, Math.min(c.alto, pe - medidas[i].altura));	// Põe o cartão no lugar (função do cartoes.js), sem passar do pé da tela nem ficar embaixo do aviso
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