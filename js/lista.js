/* Lista em níveis: o mesmo caminho do mapa (Universo › galáxia › sistema › anotação) em forma de lista, com as anotações abertas por último no topo do Universo; guarda também a escolha entre ver a Lista ou o Mapa
   Usa dados.js, util.js, espiral.js, sistemas.js e cartoes.js; quem decide qual nível aparece é o navegacao.js (chamando atualizarLista)
   Os botões de criar levam um atributo data-acao ("nova-galaxia", "novo-sistema" ou "nova-anotacao"); quem cuida do toque neles é o edicao.js */

/* ---------- Elementos e constantes ---------- */
const listaNiveis = document.querySelector("#lista");				// <nav> onde a lista do nível mostrado é montada
const tituloParaFoco = document.querySelector("#titulo-barra");		// Título da barra do topo: recebe o foco quando a lista troca de nível debaixo do dedo (ou do teclado)
const doisPaineis = window.matchMedia("(min-width: 840px)");		// Telas largas: a lista e o mapa ficam lado a lado (a mesma medida do app.css)
const CHAVE_MODO = "anotaverso-modo";								// Nome sob o qual a escolha entre Lista e Mapa fica guardada (o index.html lê a mesma chave antes de desenhar a página)
const RECENTES_NA_LISTA = 3;										// Quantas anotações abertas por último aparecem no topo do Universo
const PROFUNDIDADE = { universo: 0, galaxia: 1, sistema: 2 };		// Nível de cada tela (serve para saber se a lista subiu ou desceu)
// Desenho de cada marca, num quadro de 24 x 24: anotação é um planeta (bolinha), sistema é uma estrela de quatro pontas e galáxia é um anel com o núcleo no meio
const MARCAS = {
	planeta: [["circle", { cx: "12", cy: "12", r: "6" }]],
	sistema: [["path", { d: "M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z" }]],
	galaxia: [["circle", { cx: "12", cy: "12", r: "7.5", fill: "none", stroke: "currentColor", "stroke-width": "2" }], ["circle", { cx: "12", cy: "12", r: "3" }]]
};

/* ---------- Estado ---------- */
let modoDaTela = document.documentElement.dataset.modo === "mapa" ? "mapa" : "lista";	// "lista" ou "mapa" (o index.html já leu a escolha guardada)
let mapaAtrasado = false;											// Verdadeiro quando o mapa deixou de acompanhar o lugar mostrado ou o tamanho da janela, por estar escondido no modo Lista (o navegacao.js o põe em dia quando ele aparece)
let chaveDaLista = "";												// Nível que a lista mostra agora (por exemplo "sistema:id"); vazio antes da primeira vez
const rolagemDosNiveis = new Map();									// Onde cada nível estava rolado, para voltar ao mesmo ponto ao subir
let focarTituloNaTroca = false;										// Verdadeiro quando quem mudou de lugar pede o foco no título na próxima troca de nível (o edicao.js, depois de criar ou apagar: o botão tocado ficou para trás)

/* ---------- Lista ou Mapa ---------- */
// Função que diz se o mapa está à vista: no modo Mapa ou em tela larga, onde ele fica ao lado da lista
function mapaVisivel() {
	return doisPaineis.matches || modoDaTela === "mapa";			// Verdadeiro se o mapa aparece
}

// Função que diz se a lista está à vista: no modo Lista ou em tela larga
function listaVisivel() {
	return doisPaineis.matches || modoDaTela === "lista";			// Verdadeiro se a lista aparece
}

// Função que troca entre Lista e Mapa e guarda a escolha neste aparelho; o CSS mostra um ou outro pelo atributo data-modo do <html>
function trocarModoDaTela() {
	modoDaTela = modoDaTela === "lista" ? "mapa" : "lista";			// Inverte a escolha
	document.documentElement.dataset.modo = modoDaTela;				// O CSS passa a mostrar o outro modo (e o botão da barra troca de texto)
	// O armazenamento do navegador pode estar bloqueado, por isso o try
	try {
		localStorage.setItem(CHAVE_MODO, modoDaTela);				// Guarda a escolha
	} catch (erro) {
		// Sem armazenamento: a escolha vale só até fechar a página
	}
}

// Função que devolve quem rola a lista: em tela larga é a própria coluna da lista; no celular é a página inteira
function roladorDaLista() {
	return doisPaineis.matches ? listaNiveis : document.scrollingElement;	// Elemento que rola
}

/* ---------- Peças da lista ---------- */
// Função que cria a marca colorida de um item (planeta, estrela ou galáxia), na cor que ele tem no mapa
function criarMarca(tipo, cor) {
	const svg = elementoSvg("svg", { class: "lista-marca", viewBox: "0 0 24 24", "aria-hidden": "true" });	// Desenho da marca (função do util.js); escondido dos leitores de tela, que já ouvem o nome do item
	svg.style.color = cor;											// A cor do item no mapa (o desenho usa currentColor)
	// Cada forma do desenho: as que não têm preenchimento próprio são cheias com a cor do item
	MARCAS[tipo].forEach(function (forma) {
		svg.appendChild(elementoSvg(forma[0], Object.assign({ fill: "currentColor" }, forma[1])));	// Círculo ou caminho, com as medidas da forma
	});
	return svg;														// Devolve a marca pronta
}

// Função que cria a setinha "›" do fim de cada item (diz que o toque leva adiante)
function criarSeta() {
	const svg = elementoSvg("svg", { class: "icone lista-seta", viewBox: "0 0 24 24", "aria-hidden": "true" });	// Desenho da seta (os leitores de tela já sabem que é um link)
	svg.appendChild(elementoSvg("path", { d: "M9 6l6 6-6 6" }));	// Traço da seta, apontando para a direita
	return svg;														// Devolve a seta pronta
}

// Função que cria um item da lista: um link com a marca colorida, o nome, uma linha de detalhe e a seta; "dados" vira atributos data- (o navegacao.js usa para abrir a galáxia ou o sistema sem trocar de página)
function criarItemDaLista(endereco, tipo, cor, nome, detalhe, dados) {
	const item = document.createElement("li");						// Linha da lista
	const link = document.createElement("a");						// O item inteiro é um link (alvo grande, abre em nova aba se quiser)
	link.className = "lista-item";									// Classe para o CSS
	link.setAttribute("href", endereco);							// Endereço real do item
	Object.keys(dados || {}).forEach(function (chave) { link.dataset[chave] = dados[chave]; });	// Atributos data- (id da galáxia ou do sistema)
	const textos = document.createElement("span");					// Bloco com o nome e o detalhe
	textos.className = "lista-textos";								// Classe para o CSS
	const linhaNome = document.createElement("span");				// Nome do item
	linhaNome.className = "lista-nome";								// Classe para o CSS
	linhaNome.textContent = nome;									// Nome (textContent: texto seguro, nunca vira HTML)
	const linhaDetalhe = document.createElement("span");			// Detalhe do item (quantidades, data, caminho)
	linhaDetalhe.className = "lista-detalhe";						// Classe para o CSS
	linhaDetalhe.textContent = detalhe;								// Detalhe (texto seguro)
	textos.append(linhaNome, linhaDetalhe);							// Nome em cima, detalhe embaixo
	link.append(criarMarca(tipo, cor), textos, criarSeta());		// Marca, textos e seta, nessa ordem
	item.appendChild(link);											// Link dentro da linha
	return item;													// Devolve a linha pronta
}

// Função que cria uma seção da lista (título e itens); o título é um <h2>, já que o <h1> é o nome do lugar, na barra do topo
function criarSecao(id, titulo, itens) {
	const secao = document.createElement("section");				// Seção
	secao.className = "lista-secao";								// Classe para o CSS
	secao.setAttribute("aria-labelledby", id);						// A seção se chama como o título dela
	const cabecalho = document.createElement("h2");					// Título da seção
	cabecalho.className = "lista-titulo";							// Classe para o CSS
	cabecalho.id = id;												// Id que a seção usa como nome
	cabecalho.textContent = titulo;									// Texto do título
	const lista = document.createElement("ul");						// Lista dos itens
	lista.className = "lista-itens";								// Classe para o CSS
	lista.append(...itens);											// Os itens
	secao.append(cabecalho, lista);									// Título em cima, itens embaixo
	return secao;													// Devolve a seção pronta
}

// Função que cria um botão de uma ação: um link com cara de botão (se a ação tem "endereco") ou um botão que cria algo ali mesmo (se tem "acao", que vira data-acao)
// "acao" é { texto, endereco ou acao, principal }; o principal tem a cor de ação e o outro, só o contorno (base.css)
function criarBotaoDeAcao(acao) {
	const botao = document.createElement(acao.endereco ? "a" : "button");	// Link para outra página ou botão desta página
	if (acao.endereco) {
		botao.setAttribute("href", acao.endereco);					// Para onde o link leva
	} else {
		botao.type = "button";										// Botão comum (não envia formulário)
		botao.dataset.acao = acao.acao;								// O que o botão faz (o edicao.js lê)
	}
	botao.className = acao.principal ? "botao-principal" : "botao-secundario";	// Aparência
	botao.textContent = acao.texto;									// Texto do botão (texto seguro)
	return botao;													// Devolve o botão pronto
}

// Função que cria a linha "+ Nova…" do fim da lista: um botão da largura da lista, com o sinal de mais e o texto na cor de ação
function criarLinhaDeCriar(acao, texto) {
	const botao = document.createElement("button");					// Botão (cria ali mesmo, sem trocar de página)
	botao.type = "button";											// Botão comum
	botao.className = "lista-criar";								// Classe para o CSS
	botao.dataset.acao = acao;										// O que o botão faz (o edicao.js lê)
	const mais = elementoSvg("svg", { class: "icone lista-criar-icone", viewBox: "0 0 24 24", "aria-hidden": "true" });	// Sinal de mais, no lugar da marca colorida dos itens
	mais.appendChild(elementoSvg("path", { d: "M12 5v14M5 12h14" }));	// Os dois traços do sinal
	const rotulo = document.createElement("span");					// Texto do botão
	rotulo.textContent = texto;										// "Nova galáxia", "Novo sistema" ou "Nova anotação"
	botao.append(mais, rotulo);										// Sinal e texto
	return botao;													// Devolve a linha pronta
}

// Função que preenche um aviso do mapa (o quadro do canto de baixo) com uma frase e, se houver, os botões que resolvem; depois deixa o aviso visível
// Os avisos do mapa ficam no universo.js, no sistemas.js e no sistema.js; esta função é chamada por eles na hora de desenhar
function preencherAviso(aviso, texto, acoes) {
	const frase = document.createElement("span");					// Frase do aviso
	frase.className = "aviso-texto";								// Classe para o CSS
	frase.textContent = texto;										// Texto seguro
	const pedacos = [frase];										// Partes do aviso
	// Botões que resolvem (por exemplo, "Criar a primeira galáxia")
	if (acoes && acoes.length > 0) {
		const grupo = document.createElement("span");				// Grupo dos botões
		grupo.className = "aviso-acoes";							// Classe para o CSS
		acoes.forEach(function (acao) { grupo.appendChild(criarBotaoDeAcao(acao)); });	// Um botão por ação
		pedacos.push(grupo);										// Entra depois da frase
	}
	aviso.replaceChildren(...pedacos);								// Troca o conteúdo do aviso de uma vez
	aviso.hidden = false;											// Deixa o aviso visível
}

// Função que cria o aviso de lista vazia: o que aconteceu, o que fazer e os botões que resolvem; "acoes" é uma lista como a do criarBotaoDeAcao
function criarVazio(titulo, texto, acoes) {
	const bloco = document.createElement("div");					// Bloco do aviso
	bloco.className = "lista-vazia";								// Classe para o CSS
	const linhaTitulo = document.createElement("p");				// Título do aviso
	linhaTitulo.className = "lista-vazia-titulo";					// Classe para o CSS
	linhaTitulo.textContent = titulo;								// Texto do título
	const linhaTexto = document.createElement("p");					// Explicação
	linhaTexto.className = "lista-vazia-texto";						// Classe para o CSS
	linhaTexto.textContent = texto;									// Texto da explicação
	const botoes = document.createElement("div");					// Grupo dos botões
	botoes.className = "lista-vazia-acoes";							// Classe para o CSS
	acoes.forEach(function (acao) { botoes.appendChild(criarBotaoDeAcao(acao)); });	// Cada ação vira um botão
	bloco.append(linhaTitulo, linhaTexto, botoes);					// Título, explicação e botões
	return bloco;													// Devolve o aviso pronto
}

/* ---------- Textos ---------- */
// Função que devolve a cor de uma galáxia no mapa (o brilho em volta dela; função do espiral.js)
function corDaGalaxia(id) {
	return parametrosDaGalaxia(id).corHalo;							// Cor do brilho
}

// Função que devolve a cor da estrela de um sistema no mapa (o primeiro sorteio do sistema, o mesmo do sistemas.js e do sistema.js)
function corDoSistema(id) {
	const sorteio = criarSorteador(numeroDoId(id));					// Sorteador do sistema (funções do util.js)
	return CORES_ESTRELAS[Math.floor(sorteio() * CORES_ESTRELAS.length)];	// Cor da estrela (CORES_ESTRELAS vem do sistemas.js)
}

// Função que diz, em palavras, quando foi a última mudança: "Editada hoje", "Editada ontem", "Editada há 3 dias" ou "Editada em 12 de mar."
function quandoFoiEditada(momento) {
	const data = new Date(momento);									// Data da última mudança
	if (isNaN(data.getTime())) return "";							// Data ilegível: não diz nada
	const hoje = new Date();										// Agora
	const meiaNoite = function (d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };	// Começo do dia de uma data
	const dias = Math.round((meiaNoite(hoje) - meiaNoite(data)) / 86400000);	// Quantos dias inteiros se passaram (de um dia do calendário para o outro)
	if (dias <= 0) return "Editada hoje";							// Hoje (ou no futuro, se o relógio do aparelho mudou)
	if (dias === 1) return "Editada ontem";							// Ontem
	if (dias < 7) return `Editada há ${dias} dias`;					// Nesta semana
	const opcoes = { day: "numeric", month: "short" };				// Dia e mês abreviado
	if (data.getFullYear() !== hoje.getFullYear()) opcoes.year = "numeric";	// De outro ano: mostra o ano também
	return "Editada em " + data.toLocaleDateString("pt-BR", opcoes);	// Data por extenso, à brasileira
}

// Função que monta o detalhe de uma anotação: quando foi editada e o que há dentro dela (ou "Vazia")
function detalheDaAnotacao(planeta, dados) {
	const notas = dados.notas.filter(function (n) { return n.planetaId === planeta.id; });	// Notas da anotação
	const pastas = dados.pastas.filter(function (p) { return p.planetaId === planeta.id; }).length;	// Quantas pastas
	const arquivos = dados.arquivos.filter(function (a) { return a.planetaId === planeta.id; });	// Arquivos anexados
	const semTexto = !planeta.texto || planeta.texto.trim() === "";	// A anotação principal está em branco?
	if (semTexto && notas.length === 0 && pastas === 0 && arquivos.length === 0) return "Vazia";	// Nada escrito nem guardado
	// A mudança mais recente entre a anotação, as notas e os arquivos (as datas ISO podem ser comparadas como texto)
	let ultima = planeta.atualizadoEm || planeta.criadoEm || "";	// Começa pela anotação principal
	notas.concat(arquivos).forEach(function (item) {
		const momento = item.atualizadoEm || item.criadoEm || "";	// Última mudança do item
		if (momento > ultima) ultima = momento;						// Mais recente: fica com ela
	});
	const partes = [quandoFoiEditada(ultima)];						// Começa pela data
	if (notas.length > 0) partes.push(textoDaQuantidade(notas.length, "", "1 nota", "notas"));	// Notas (função do cartoes.js)
	if (pastas > 0) partes.push(textoDaQuantidade(pastas, "", "1 pasta", "pastas"));	// Pastas
	if (arquivos.length > 0) partes.push(textoDaQuantidade(arquivos.length, "", "1 arquivo", "arquivos"));	// Arquivos
	return partes.filter(Boolean).join(" · ");						// Junta com um ponto no meio
}

/* ---------- Níveis ---------- */
// Função que monta o Universo: as anotações abertas por último e as galáxias
function montarUniverso(dados) {
	const pedacos = [];												// Seções da lista
	// Anotações abertas por último que ainda existem (lerRecentes vem do dados.js)
	const recentes = [];											// Itens dos recentes
	lerRecentes().some(function (id) {
		const planeta = dados.planetas.find(function (p) { return p.id === id; });	// A anotação
		const sistema = planeta && dados.sistemas.find(function (s) { return s.id === planeta.sistemaId; });	// O sistema dela
		const galaxia = sistema && dados.galaxias.find(function (g) { return g.id === sistema.galaxiaId; });	// A galáxia dela
		if (galaxia) recentes.push(criarItemDaLista("anotacao.html?planeta=" + encodeURIComponent(planeta.id), "planeta", aparenciaDaVaga(planeta.vaga).cor, planeta.nome, galaxia.nome + " › " + sistema.nome));	// Item com o caminho até ela (aparenciaDaVaga vem do sistemas.js)
		return recentes.length >= RECENTES_NA_LISTA;				// Para quando já há o bastante
	});
	if (recentes.length > 0) pedacos.push(criarSecao("lista-recentes", "Recentes", recentes));	// Seção só aparece se houver recentes

	// Sem galáxias: aviso com os dois caminhos
	if (dados.galaxias.length === 0) {
		pedacos.push(criarVazio("Seu universo está vazio", "Crie a primeira galáxia ou traga as anotações de outro aparelho.", [
			{ texto: "Criar a primeira galáxia", acao: "nova-galaxia", principal: true },	// Abre a janelinha do nome (edicao.js)
			{ texto: "Importar um backup", endereco: "backup.html" }	// Trazer de outro aparelho
		]));
		return pedacos;												// Nada mais a mostrar
	}

	// Uma linha por galáxia, com a quantidade de sistemas e de anotações
	const itens = dados.galaxias.map(function (galaxia) {
		const idsDosSistemas = dados.sistemas.filter(function (s) { return s.galaxiaId === galaxia.id; }).map(function (s) { return s.id; });	// Sistemas da galáxia
		const anotacoes = dados.planetas.filter(function (p) { return idsDosSistemas.includes(p.sistemaId); }).length;	// Anotações em todos eles
		const partes = [textoDaQuantidade(idsDosSistemas.length, "Nenhum sistema", "1 sistema", "sistemas")];	// Quantos sistemas
		if (anotacoes > 0) partes.push(textoDaQuantidade(anotacoes, "", "1 anotação", "anotações"));	// Quantas anotações (só se houver)
		return criarItemDaLista("index.html?galaxia=" + encodeURIComponent(galaxia.id), "galaxia", corDaGalaxia(galaxia.id), galaxia.nome, partes.join(" · "), { galaxiaId: galaxia.id });	// Item da galáxia
	});
	const secao = criarSecao("lista-principal", "Galáxias · " + itens.length, itens);	// Seção das galáxias
	secao.appendChild(criarLinhaDeCriar("nova-galaxia", "Nova galáxia"));	// Linha de criar no fim (não flutua, para não cobrir o último item)
	pedacos.push(secao);											// Entra na lista
	return pedacos;													// Devolve as seções
}

// Função que monta uma galáxia: os sistemas dela
function montarGalaxia(dados, galaxia) {
	const sistemas = dados.sistemas.filter(function (s) { return s.galaxiaId === galaxia.id; });	// Sistemas da galáxia
	// Sem sistemas: aviso com o caminho para criar
	if (sistemas.length === 0) {
		return [criarVazio("Nenhum sistema nesta galáxia", "Os sistemas guardam as anotações. Um sistema pode ser um período, uma matéria ou um projeto.", [
			{ texto: "Criar o primeiro sistema", acao: "novo-sistema", principal: true }	// Abre a janelinha do nome (edicao.js)
		])];
	}
	// Uma linha por sistema, com a quantidade de anotações
	const itens = sistemas.map(function (sistema) {
		const anotacoes = dados.planetas.filter(function (p) { return p.sistemaId === sistema.id; }).length;	// Anotações do sistema
		return criarItemDaLista("index.html?galaxia=" + encodeURIComponent(galaxia.id) + "&sistema=" + encodeURIComponent(sistema.id), "sistema", corDoSistema(sistema.id), sistema.nome, textoDaQuantidade(anotacoes, "Nenhuma anotação", "1 anotação", "anotações"), { sistemaId: sistema.id });	// Item do sistema
	});
	const secao = criarSecao("lista-principal", "Sistemas · " + itens.length, itens);	// Seção dos sistemas
	secao.appendChild(criarLinhaDeCriar("novo-sistema", "Novo sistema"));	// Linha de criar no fim
	return [secao];
}

// Função que monta um sistema: as anotações dele
function montarSistema(dados, sistema) {
	const planetas = dados.planetas.filter(function (p) { return p.sistemaId === sistema.id; });	// Anotações do sistema
	// Sem anotações: aviso com o caminho para criar
	if (planetas.length === 0) {
		return [criarVazio("Nenhuma anotação neste sistema", "Cada anotação vira um planeta deste sistema.", [
			{ texto: "Criar a primeira anotação", acao: "nova-anotacao", principal: true }	// Cria e abre a anotação com o cursor no nome (edicao.js)
		])];
	}
	// Uma linha por anotação, com a data e o que há dentro
	const itens = planetas.map(function (planeta) {
		return criarItemDaLista("anotacao.html?planeta=" + encodeURIComponent(planeta.id), "planeta", aparenciaDaVaga(planeta.vaga).cor, planeta.nome, detalheDaAnotacao(planeta, dados));	// Item da anotação
	});
	const secao = criarSecao("lista-principal", "Anotações · " + itens.length, itens);	// Seção das anotações
	secao.appendChild(criarLinhaDeCriar("nova-anotacao", "Nova anotação"));	// Linha de criar no fim
	return [secao];
}

// Função que devolve o nome de um lugar, que só ele tem: "universo:", "galaxia:id" ou "sistema:id" (o aviso "Desfazer" usa o mesmo nome para saber em que tela aparece)
function chaveDoLugar(destino, galaxia, sistema) {
	return destino + ":" + (destino === "galaxia" ? galaxia.id : destino === "sistema" ? sistema.id : "");	// Nível e, fora do Universo, o id
}
// Função que mostra na lista o nível recebido ("universo", "galaxia" ou "sistema"); "galaxia" e "sistema" são os que a tela mostra; "forcar" refaz a lista mesmo que o nível seja o mesmo (dados que mudaram)
function atualizarLista(destino, galaxia, sistema, forcar) {
	const chave = chaveDoLugar(destino, galaxia, sistema);			// Nível pedido
	if (chave === chaveDaLista && !forcar) return;					// Já está à mostra: nada a refazer (o fim do zoom pede de novo)
	const mesmoNivel = chave === chaveDaLista;						// Só os dados mudaram (a rolagem fica onde está)
	const nivelAnterior = chaveDaLista.split(":")[0];				// Nível que estava à mostra
	const subiu = chaveDaLista !== "" && PROFUNDIDADE[destino] < PROFUNDIDADE[nivelAnterior];	// Verdadeiro se a lista subiu de nível (voltar)
	const focoNaLista = listaNiveis.contains(document.activeElement);	// O foco estava num item da lista? (ele vai sumir junto com o item)
	if (chaveDaLista !== "" && !mesmoNivel) rolagemDosNiveis.set(chaveDaLista, roladorDaLista().scrollTop);	// Guarda onde o nível anterior estava rolado
	chaveDaLista = chave;											// Anota o nível novo

	// Monta as seções do nível (carregar vem do dados.js; uma leitura só para a lista inteira)
	const dados = carregar();										// Tudo o que está salvo
	let pedacos = [];												// Seções da lista
	if (destino === "universo") pedacos = montarUniverso(dados);	// Universo
	if (destino === "galaxia") pedacos = montarGalaxia(dados, galaxia);	// Galáxia
	if (destino === "sistema") pedacos = montarSistema(dados, sistema);	// Sistema
	listaNiveis.replaceChildren(...pedacos);						// Troca o conteúdo da lista de uma vez

	// Rolagem: ao subir, volta ao ponto onde o nível estava; ao descer, começa do topo (só quando a lista está à vista, senão quem rola é o mapa)
	if (!mesmoNivel && listaVisivel()) roladorDaLista().scrollTop = subiu ? (rolagemDosNiveis.get(chave) || 0) : 0;	// Rola para o lugar certo
	// O item focado sumiu (ou o lugar mudou depois de criar ou apagar): o foco vai para o nome do lugar novo, na barra (quem usa teclado ou leitor de tela continua do começo da página nova)
	const pedido = focarTituloNaTroca && !mesmoNivel;				// O edicao.js pediu o foco no título e o nível trocou
	if (!mesmoNivel) focarTituloNaTroca = false;					// O pedido vale só para esta troca
	if (focoNaLista || pedido) tituloParaFoco.focus({ preventScroll: true });	// Foco no título da barra
}

// Função que dá o foco a uma anotação da lista, que rola até ela aparecer (depois de desfazer); com a lista escondida, o foco vai para o nome do lugar, na barra
function focarAnotacaoNaLista(planetaId) {
	const endereco = "anotacao.html?planeta=" + encodeURIComponent(planetaId);	// Endereço do item dela
	const item = listaVisivel() ? Array.from(listaNiveis.querySelectorAll("a.lista-item")).find(function (link) { return link.getAttribute("href") === endereco; }) : null;	// O item (ou nenhum)
	if (item) item.focus();											// Foco no item, à vista
	else tituloParaFoco.focus({ preventScroll: true });				// Foco no título da barra
}
