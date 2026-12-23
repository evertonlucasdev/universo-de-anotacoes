/* Pastas e notas da página da anotação: a árvore de pastas, notas e arquivos do planeta (usa dados.js), num painel que sobe de baixo (telas estreitas) ou numa barra lateral fixa (telas largas); quem abre, salva e apaga as notas é o anotacao.js, que recebe os pedidos daqui, e quem anexa e mostra os arquivos é o anexos.js */

/* ---------- Elementos e constantes ---------- */
const barraLateral = document.querySelector("#barra-lateral");			// <aside> da barra lateral (telas largas; fica escondido nas estreitas)
const painelDasPastas = document.querySelector("#painel-pastas");		// Painel (<dialog>) que sobe de baixo com as pastas e notas (telas estreitas)
const conteudoDasPastas = document.querySelector("#conteudo-pastas");	// Título, botões de criar e árvore: muda de lugar entre o painel e a barra lateral conforme a largura
const botaoAbrirPastas = document.querySelector("#abrir-pastas");		// Botão "Pastas e notas" da página (abre o painel)
const rotuloDoBotaoPastas = document.querySelector("#rotulo-pastas");	// Texto desse botão ("Pastas e notas · 3")
const botaoFecharPastas = document.querySelector("#fechar-pastas");		// Botão "Fechar" do painel
const tituloDasPastas = document.querySelector("#titulo-pastas");		// Título "Pastas e notas" (no painel, com o nome da anotação)
const avisoDasPastas = document.querySelector("#aviso-pastas");			// Linha de avisos do painel ("Anexando…", "Arquivo anexado"...)
const botaoNovaNota = document.querySelector("#nova-nota");				// Botão "+ Nota" (fora das pastas)
const botaoNovaPasta = document.querySelector("#nova-pasta");			// Botão "+ Pasta" (fora das pastas)
const botaoNovoArquivo = document.querySelector("#novo-arquivo");		// Botão "+ Arquivo" (fora das pastas)
const listaDaArvore = document.querySelector("#arvore");				// <ul> onde a árvore é desenhada
const janelaDaArvore = document.querySelector("#janela");				// Janelinha (<dialog>) das ações, dos nomes de pasta e do "mover para…"
const formularioDaJanela = document.querySelector("#janela-form");		// <form> da janelinha (o Enter envia)
const tituloDaJanela = document.querySelector("#janela-titulo");		// Título da janelinha
const textoDaJanela = document.querySelector("#janela-texto");			// Texto logo abaixo do título (o nome do item)
const corpoDaJanela = document.querySelector("#janela-corpo");			// Meio da janelinha (botões de ação, campo de nome ou lista de destinos)
const erroDaJanela = document.querySelector("#janela-erro");			// Aviso de problema da janelinha
const botoesDaJanela = document.querySelector("#janela-botoes");		// Botões do rodapé da janelinha
const CHAVE_PASTAS_ABERTAS = "anotaverso-pastas-abertas";				// Nome da gaveta do localStorage onde ficam as pastas abertas (para a árvore continuar como estava depois de recarregar)
const NOME_NOVA_NOTA = "Nova nota";										// Nome que uma nota recém-criada recebe (o campo do nome já abre selecionado para trocar)
const TAMANHO_MAXIMO_NOME_DE_PASTA = 200;								// Quantas letras cabem no nome de uma pasta
const TELA_LARGA = window.matchMedia("(min-width: 840px)");			// Nas telas largas as pastas e notas ficam fixas à esquerda; nas estreitas, num painel que sobe de baixo (a mesma largura do css/arvore.css)
const URI_SVG = "http://www.w3.org/2000/svg";							// Endereço que identifica os elementos SVG
const COMPARADOR_DE_NOMES = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" });	// Compara nomes sem ligar para acentos e maiúsculas e lendo números como números ("Aula 2" vem antes de "Aula 10")
const ICONES = {														// Desenhos dos ícones: cada peça é [elemento, atributos], desenhada num quadrado de 20 por 20
	seta: [["path", { d: "M7.5 5l5 5-5 5" }]],							// Seta da pasta (aponta para a direita; o CSS gira quando a pasta abre)
	pasta: [["path", { d: "M2.5 6.2a1.7 1.7 0 0 1 1.7-1.7h3.1l1.8 2h7a1.7 1.7 0 0 1 1.7 1.7v6.1a1.7 1.7 0 0 1-1.7 1.7H4.2a1.7 1.7 0 0 1-1.7-1.7z" }]],	// Pasta
	nota: [["path", { d: "M5.5 2.5h6l4 4v10a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1z" }], ["path", { d: "M11.5 2.5v4h4" }], ["path", { d: "M7.5 10.5h5M7.5 13.5h5" }]],	// Folha com a dobra e duas linhas de texto
	planeta: [["circle", { cx: 10, cy: 10, r: 4.2 }], ["ellipse", { cx: 10, cy: 10, rx: 8.2, ry: 2.6, transform: "rotate(-24 10 10)" }]],	// Planeta com anel
	imagem: [["rect", { x: 2.5, y: 4, width: 15, height: 12, rx: 1.8 }], ["circle", { cx: 7.2, cy: 8.2, r: 1.4 }], ["path", { d: "M3 14.5l4.2-3.7 3 2.6 2.3-2 4.5 3.6" }]],	// Moldura com sol e montanhas
	pdf: [["path", { d: "M5.5 2.5h6l4 4v10a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1z" }], ["path", { d: "M11.5 2.5v4h4" }], ["rect", { x: 3, y: 10, width: 9.5, height: 5, rx: 1 }]],	// Folha com uma faixa (o rótulo do documento)
	mais: [["circle", { cx: 4.5, cy: 10, r: 1.6 }], ["circle", { cx: 10, cy: 10, r: 1.6 }], ["circle", { cx: 15.5, cy: 10, r: 1.6 }]]	// Três pontinhos (o botão de ações de cada item; o CSS preenche os círculos)
};

/* ---------- Estado ---------- */
let arvorePlanetaId = null;												// Id do planeta cujas pastas e notas aparecem (null antes de a árvore ser iniciada)
let arvoreAcoes = null;													// Funções do anotacao.js chamadas daqui: { abrir, apagar, avisar, inserirAnexo }
let itemAbertoNaArvore = { tipo: "planeta", id: null };					// O que está aberto na página: o planeta (a anotação principal) ou uma nota
let aoEnviarJanela = null;												// Função que o Enter (ou o botão principal) da janelinha executa (null quando não há)
let focoAoFecharJanela = null;											// O que recebe o foco quando a janelinha fecha: { tipo, id, mais } (null: o navegador devolve o foco ao botão de antes)
const pastasAbertas = new Set(lerPastasAbertas());						// Ids das pastas abertas (mostrando o que há dentro delas)

/* ---------- Pastas abertas ---------- */
// Função que lê, do localStorage, os ids das pastas que estavam abertas
function lerPastasAbertas() {
	// O texto salvo pode estar quebrado ou o localStorage pode estar bloqueado
	try {
		const lista = JSON.parse(localStorage.getItem(CHAVE_PASTAS_ABERTAS) || "[]");	// Lista salva (ou lista vazia)
		return Array.isArray(lista) ? lista.filter(function (id) { return typeof id === "string"; }) : [];	// Só ids em forma de texto
	} catch (erro) {
		return [];														// Não deu para ler: começa sem pastas abertas
	}
}

// Função que guarda no localStorage os ids das pastas abertas (só os últimos 500, para a lista não crescer sem fim)
function guardarPastasAbertas() {
	// O localStorage pode estar cheio ou bloqueado: não é grave, a árvore só não lembra das pastas abertas
	try {
		localStorage.setItem(CHAVE_PASTAS_ABERTAS, JSON.stringify(Array.from(pastasAbertas).slice(-500)));	// Grava a lista
	} catch (erro) {
		// Nada a fazer
	}
}

// Função que marca como abertas a pasta recebida e todas as pastas que estão acima dela (para o item ficar à vista)
function abrirPastasAteAqui(pastaId) {
	const dados = carregar();											// Tudo o que está salvo (função do dados.js)
	let atual = dados.pastas.find(function (p) { return p.id === pastaId; });	// A pasta
	let voltas = 0;														// Contador de segurança (as pastas nunca passam do limite de níveis)
	while (atual && voltas <= PROFUNDIDADE_MAXIMA_DE_PASTAS) {			// Sobe de pasta em pasta
		pastasAbertas.add(atual.id);									// Abre a pasta
		const paiId = atual.paiId;										// A pasta de cima
		atual = paiId ? dados.pastas.find(function (p) { return p.id === paiId; }) : null;	// Sobe (ou para, se estiver direto no planeta)
		voltas++;														// Conta a volta
	}
	guardarPastasAbertas();												// Lembra das pastas abertas
}

/* ---------- Ícones ---------- */
// Função que desenha um ícone (um <svg> pequeno) a partir do nome dele na lista ICONES
function criarIcone(nome, classe) {
	const svg = document.createElementNS(URI_SVG, "svg");				// Elemento SVG
	svg.setAttribute("viewBox", "0 0 20 20");							// Quadrado de 20 por 20
	svg.setAttribute("class", classe || "arvore-icone");				// O CSS dá o tamanho e o traço
	svg.setAttribute("aria-hidden", "true");							// Enfeite: os leitores de tela não leem
	svg.setAttribute("focusable", "false");								// O ícone não recebe foco (nem em navegadores antigos)
	ICONES[nome].forEach(function (peca) {								// Para cada peça do desenho
		const forma = document.createElementNS(URI_SVG, peca[0]);		// Elemento da peça (path, circle...)
		Object.keys(peca[1]).forEach(function (atributo) { forma.setAttribute(atributo, peca[1][atributo]); });	// Copia os atributos da peça
		svg.appendChild(forma);											// Coloca a peça no ícone
	});
	return svg;															// Ícone pronto
}

/* ---------- Dados da árvore ---------- */
// Função que compara dois itens (pastas ou notas) pelo nome, para ordenar; nomes iguais ficam na ordem de criação
function compararPorNome(a, b) {
	const porNome = COMPARADOR_DE_NOMES.compare(a.nome, b.nome);		// Compara os nomes
	if (porNome !== 0) return porNome;									// Nomes diferentes: decide por eles
	if (a.criadoEm !== b.criadoEm) return String(a.criadoEm) < String(b.criadoEm) ? -1 : 1;	// Nomes iguais: o mais antigo vem primeiro
	return a.id < b.id ? -1 : (a.id > b.id ? 1 : 0);					// Ainda iguais: desempata pelo id (a ordem é sempre a mesma)
}

// Função que lê os dados do planeta e os organiza para desenhar: o planeta, as pastas de cada pasta e as notas e os arquivos de cada pasta (os da "raiz" ficam na chave null), tudo em ordem de nome
function montarMapas() {
	const dados = carregar();											// Tudo o que está salvo (função do dados.js)
	const mapas = {														// Resultado
		dados: dados,													// Os dados completos (para as funções do dados.js que precisam deles)
		planeta: dados.planetas.find(function (p) { return p.id === arvorePlanetaId; }) || null,	// O planeta (ou null se ele sumiu)
		pastasPorId: new Map(),											// Pastas do planeta, achadas pelo id
		pastasPorPai: new Map(),										// Pastas de cada pasta (chave null: as que ficam direto no planeta)
		notasPorPasta: new Map(),										// Notas de cada pasta (chave null: as que ficam direto no planeta)
		arquivosPorPasta: new Map()										// Arquivos de cada pasta (chave null: os que ficam direto no planeta)
	};
	dados.arquivos.forEach(function (arquivo) {							// Para cada arquivo
		if (arquivo.planetaId !== arvorePlanetaId) return;				// De outro planeta: não interessa
		const chave = arquivo.pastaId || null;							// A pasta onde ele está (ou null)
		if (!mapas.arquivosPorPasta.has(chave)) mapas.arquivosPorPasta.set(chave, []);	// Primeiro arquivo deste lugar: cria a lista
		mapas.arquivosPorPasta.get(chave).push(arquivo);				// Coloca o arquivo na lista do lugar dele
	});
	mapas.arquivosPorPasta.forEach(function (lista) { lista.sort(compararPorNome); });	// Arquivos em ordem de nome
	dados.pastas.forEach(function (pasta) {								// Para cada pasta
		if (pasta.planetaId !== arvorePlanetaId) return;				// De outro planeta: não interessa
		mapas.pastasPorId.set(pasta.id, pasta);							// Guarda pelo id
		const chave = pasta.paiId || null;								// A pasta de cima (ou null)
		if (!mapas.pastasPorPai.has(chave)) mapas.pastasPorPai.set(chave, []);	// Primeira pasta deste lugar: cria a lista
		mapas.pastasPorPai.get(chave).push(pasta);						// Coloca a pasta na lista do lugar dela
	});
	dados.notas.forEach(function (nota) {								// Para cada nota
		if (nota.planetaId !== arvorePlanetaId) return;					// De outro planeta: não interessa
		const chave = nota.pastaId || null;								// A pasta onde ela está (ou null)
		if (!mapas.notasPorPasta.has(chave)) mapas.notasPorPasta.set(chave, []);	// Primeira nota deste lugar: cria a lista
		mapas.notasPorPasta.get(chave).push(nota);						// Coloca a nota na lista do lugar dela
	});
	mapas.pastasPorPai.forEach(function (lista) { lista.sort(compararPorNome); });	// Pastas em ordem de nome
	mapas.notasPorPasta.forEach(function (lista) { lista.sort(compararPorNome); });	// Notas em ordem de nome
	return mapas;														// Dados prontos para desenhar
}

// Função que monta o endereço da página de um planeta, ou de uma nota dele (o mesmo formato que o anotacao.js lê)
function enderecoDaAnotacao(planetaId, notaId) {
	return "anotacao.html?planeta=" + encodeURIComponent(planetaId) + (notaId ? "&nota=" + encodeURIComponent(notaId) : "");	// Endereço pronto
}

/* ---------- Desenho da árvore ---------- */
// Função que monta o botão de três pontinhos (as ações) de uma pasta ou de uma nota
function montarBotaoMais(tipo, item) {
	const botao = document.createElement("button");						// Botão
	botao.type = "button";												// Não envia formulário
	botao.className = "arvore-mais";									// O CSS desenha o botão (ele só aparece quando a linha está em foco ou sob o mouse)
	botao.dataset.tipo = tipo;											// Guarda o tipo do item
	botao.dataset.id = item.id;											// Guarda o id do item
	botao.title = "Ações";												// Dica
	const doTipo = { pasta: "da pasta ", nota: "da nota ", arquivo: "do arquivo " };	// Começo do nome do botão, de cada tipo
	botao.setAttribute("aria-label", "Ações " + doTipo[tipo] + item.nome);	// Nome do botão para os leitores de tela (textContent e atributos: texto seguro)
	botao.setAttribute("aria-haspopup", "dialog");						// Avisa que o botão abre uma janelinha
	botao.appendChild(criarIcone("mais", "arvore-icone arvore-pontos"));	// Três pontinhos
	return botao;														// Botão pronto
}

// Função que monta a linha do planeta (a anotação principal), no alto da árvore
function montarLinhaDoPlaneta(planeta) {
	const linha = document.createElement("div");						// Linha
	linha.className = "arvore-linha";									// O CSS desenha a linha
	linha.style.setProperty("--nivel", "0");							// Sem recuo
	const link = document.createElement("a");							// O planeta é um link para a anotação principal
	link.className = "arvore-nome";										// O CSS desenha o link
	link.href = enderecoDaAnotacao(planeta.id, null);					// Endereço real (vale também para abrir em outra aba)
	link.dataset.tipo = "planeta";										// Guarda o tipo do item
	link.dataset.id = planeta.id;										// Guarda o id do item
	link.title = planeta.nome;											// Dica com o nome inteiro (nomes longos são cortados com "…")
	if (itemAbertoNaArvore.tipo === "planeta") link.setAttribute("aria-current", "page");	// É o que está aberto: o CSS destaca e os leitores de tela avisam
	const texto = document.createElement("span");						// Nome
	texto.className = "arvore-texto";									// O CSS corta nomes longos com "…"
	texto.textContent = planeta.nome;									// Nome (textContent: texto seguro)
	link.append(criarIcone("planeta"), texto);							// Ícone e nome
	linha.appendChild(link);											// Coloca o link na linha
	return linha;														// Linha pronta
}

// Função que monta o item de uma pasta, com as pastas e notas de dentro dela
function montarPasta(pasta, nivel, mapas) {
	const item = document.createElement("li");							// Item da lista
	item.className = "arvore-item arvore-pasta";						// O CSS sabe que é uma pasta
	const aberta = pastasAbertas.has(pasta.id);							// A pasta está aberta?
	const linha = document.createElement("div");						// Linha
	linha.className = "arvore-linha";									// O CSS desenha a linha
	linha.style.setProperty("--nivel", String(nivel));					// Recuo: um passo por nível
	const botao = document.createElement("button");						// Clicar na pasta abre ou fecha
	botao.type = "button";												// Não envia formulário
	botao.className = "arvore-nome";									// O CSS desenha o botão
	botao.dataset.tipo = "pasta";										// Guarda o tipo do item
	botao.dataset.id = pasta.id;										// Guarda o id do item
	botao.title = pasta.nome;											// Dica com o nome inteiro
	botao.setAttribute("aria-expanded", String(aberta));				// Avisa os leitores de tela se está aberta
	const texto = document.createElement("span");						// Nome
	texto.className = "arvore-texto";									// O CSS corta nomes longos com "…"
	texto.textContent = pasta.nome;										// Nome (textContent: texto seguro)
	botao.append(criarIcone("seta", "arvore-seta"), criarIcone("pasta"), texto);	// Seta, ícone da pasta e nome
	linha.append(botao, montarBotaoMais("pasta", pasta));				// Botão da pasta e botão de ações
	item.appendChild(linha);											// Coloca a linha no item
	const filhos = montarFilhos(pasta.id, nivel + 1, mapas);			// O que há dentro da pasta
	if (filhos) {														// Se há algo dentro
		filhos.hidden = !aberta;										// Pasta fechada esconde o que há dentro
		item.appendChild(filhos);										// Coloca a lista de dentro no item
	}
	return item;														// Item pronto
}

// Função que monta o item de uma nota; "nivel" é o nível da pasta onde ela está (o recuo é o mesmo das pastas do mesmo lugar)
function montarNota(nota, nivel) {
	const item = document.createElement("li");							// Item da lista
	item.className = "arvore-item arvore-nota";							// O CSS sabe que é uma nota
	const linha = document.createElement("div");						// Linha
	linha.className = "arvore-linha";									// O CSS desenha a linha
	linha.style.setProperty("--nivel", String(nivel));					// Recuo: um passo por nível
	const link = document.createElement("a");							// A nota é um link para a página dela
	link.className = "arvore-nome";										// O CSS desenha o link
	link.href = enderecoDaAnotacao(arvorePlanetaId, nota.id);			// Endereço real (vale também para abrir em outra aba)
	link.dataset.tipo = "nota";											// Guarda o tipo do item
	link.dataset.id = nota.id;											// Guarda o id do item
	link.title = nota.nome;												// Dica com o nome inteiro
	if (itemAbertoNaArvore.tipo === "nota" && itemAbertoNaArvore.id === nota.id) link.setAttribute("aria-current", "page");	// É a nota aberta: o CSS destaca e os leitores de tela avisam
	const texto = document.createElement("span");						// Nome
	texto.className = "arvore-texto";									// O CSS corta nomes longos com "…"
	texto.textContent = nota.nome;										// Nome (textContent: texto seguro)
	link.append(criarIcone("nota"), texto);								// Ícone e nome
	linha.append(link, montarBotaoMais("nota", nota));					// Link da nota e botão de ações
	item.appendChild(linha);											// Coloca a linha no item
	return item;														// Item pronto
}

// Função que monta o item de um arquivo (imagem ou PDF); clicar nele abre o visualizador; "nivel" é o nível da pasta onde ele está
function montarArquivo(arquivo, nivel) {
	const item = document.createElement("li");							// Item da lista
	item.className = "arvore-item arvore-arquivo";						// O CSS sabe que é um arquivo
	const linha = document.createElement("div");						// Linha
	linha.className = "arvore-linha";									// O CSS desenha a linha
	linha.style.setProperty("--nivel", String(nivel));					// Recuo: um passo por nível
	const botao = document.createElement("button");						// Clicar no arquivo abre o visualizador
	botao.type = "button";												// Não envia formulário
	botao.className = "arvore-nome";									// O CSS desenha o botão
	botao.dataset.tipo = "arquivo";										// Guarda o tipo do item
	botao.dataset.id = arquivo.id;										// Guarda o id do item
	botao.title = arquivo.nome + " (" + formatarTamanho(arquivo.tamanho) + ")";	// Dica com o nome inteiro e o tamanho (formatarTamanho é do arquivos.js)
	botao.setAttribute("aria-haspopup", "dialog");						// Avisa que o botão abre uma janela
	const texto = document.createElement("span");						// Nome
	texto.className = "arvore-texto";									// O CSS corta nomes longos com "…"
	texto.textContent = arquivo.nome;									// Nome (textContent: texto seguro)
	botao.append(criarIcone(ehImagem(arquivo.tipo) ? "imagem" : "pdf"), texto);	// Ícone e nome (ehImagem é do arquivos.js)
	linha.append(botao, montarBotaoMais("arquivo", arquivo));			// Botão do arquivo e botão de ações
	item.appendChild(linha);											// Coloca a linha no item
	return item;														// Item pronto
}

// Função que monta a lista do que há dentro de um lugar (a pasta "paiId", ou o planeta se for null): primeiro as pastas, depois as notas e por fim os arquivos; devolve null se não há nada
function montarFilhos(paiId, nivel, mapas) {
	if (nivel > PROFUNDIDADE_MAXIMA_DE_PASTAS + 1) return null;			// Proteção: os dados nunca passam do limite de níveis
	const pastas = mapas.pastasPorPai.get(paiId) || [];					// Pastas deste lugar
	const notas = mapas.notasPorPasta.get(paiId) || [];					// Notas deste lugar
	const arquivos = mapas.arquivosPorPasta.get(paiId) || [];			// Arquivos deste lugar
	if (pastas.length + notas.length + arquivos.length === 0) return null;	// Vazio: não há lista
	const lista = document.createElement("ul");							// Lista
	lista.className = "arvore-filhos";									// O CSS tira os marcadores
	pastas.forEach(function (pasta) { lista.appendChild(montarPasta(pasta, nivel, mapas)); });	// Pastas primeiro
	notas.forEach(function (nota) { lista.appendChild(montarNota(nota, nivel)); });	// Notas depois
	arquivos.forEach(function (arquivo) { lista.appendChild(montarArquivo(arquivo, nivel)); });	// Arquivos por último
	return lista;														// Lista pronta
}

// Função que escreve quantos itens há no planeta no botão "Pastas e notas" e o nome da anotação no título do painel
function escreverContagem(mapas) {
	let total = 0;														// Pastas, notas e arquivos do planeta
	mapas.pastasPorPai.forEach(function (lista) { total += lista.length; });	// Pastas
	mapas.notasPorPasta.forEach(function (lista) { total += lista.length; });	// Notas
	mapas.arquivosPorPasta.forEach(function (lista) { total += lista.length; });	// Arquivos
	rotuloDoBotaoPastas.textContent = total > 0 ? "Pastas e notas · " + total : "Pastas e notas";	// "Pastas e notas · 3" (textContent: texto seguro)
	tituloDasPastas.textContent = TELA_LARGA.matches ? "Pastas e notas" : "Pastas e notas · " + mapas.planeta.nome;	// No painel, com o nome da anotação; na barra lateral ele já está logo abaixo
}

// Função que dá o foco a um item da árvore: foco = { tipo, id, mais }; "mais" true escolhe o botão de ações em vez do nome
function focarNaArvore(foco) {
	const classe = foco.mais ? ".arvore-mais" : ".arvore-nome";			// Qual botão da linha
	const alvo = Array.from(listaDaArvore.querySelectorAll(classe)).find(function (elemento) { return elemento.dataset.tipo === foco.tipo && elemento.dataset.id === foco.id; });	// Procura o elemento (comparando os dados guardados, sem montar seletores com texto de fora)
	if (alvo) alvo.focus({ preventScroll: false });						// Dá o foco (a barra rola até ele, se preciso)
}

// Função que diz se a árvore está à vista: sempre nas telas largas; nas estreitas, só com o painel aberto
function arvoreAVista() {
	return TELA_LARGA.matches || painelDasPastas.open;					// Barra lateral ou painel aberto
}

// Função que devolve o foco à árvore depois de ela ser redesenhada: ao item pedido ou, se ela está escondida (painel fechado), ao botão que abre o painel
function devolverFocoAArvore(foco) {
	if (arvoreAVista()) focarNaArvore(foco);							// Árvore à vista: o foco volta ao item
	else botaoAbrirPastas.focus({ preventScroll: true });				// Painel fechado: o foco vai para o botão que o abre
}

// Função que desenha a árvore inteira de novo; "foco" (opcional) diz quem recebe o foco depois
function desenharArvore(foco) {
	const mapas = montarMapas();										// Dados organizados
	// Planeta que sumiu (apagado em outra aba): não há o que desenhar
	if (!mapas.planeta) {
		listaDaArvore.replaceChildren();								// Esvazia a árvore
		return;															// Nada mais a fazer
	}
	const raiz = document.createElement("li");							// Item do planeta, que guarda tudo o que há dentro dele
	raiz.className = "arvore-item";										// O CSS sabe que é um item
	raiz.appendChild(montarLinhaDoPlaneta(mapas.planeta));				// Linha do planeta
	const filhos = montarFilhos(null, 1, mapas);						// Pastas e notas que ficam direto no planeta
	if (filhos) {														// Se há algo
		raiz.appendChild(filhos);										// Coloca a lista
	} else {															// Se não há nada
		const vazio = document.createElement("p");						// Dica
		vazio.className = "arvore-vazio";								// O CSS deixa a dica discreta
		vazio.textContent = "Ainda não há pastas, notas nem arquivos aqui. Crie com os botões acima.";	// Texto da dica
		raiz.appendChild(vazio);										// Coloca a dica
	}
	listaDaArvore.replaceChildren(raiz);								// Troca o desenho antigo pelo novo de uma vez só (a rolagem não pula)
	escreverContagem(mapas);											// Quantos itens há (no botão) e o nome da anotação (no título do painel)
	if (foco) focarNaArvore(foco);										// Devolve o foco a quem pediu
}

/* ---------- Janelinha ---------- */
// Função que esvazia a janelinha e escreve o título e o texto dela; a janelinha é a mesma para as ações, o nome da pasta e o "mover para…"; "comCampo" true a põe no alto da tela do celular, para o teclado não cobrir o campo
function prepararJanela(titulo, texto, comCampo) {
	tituloDaJanela.textContent = titulo;								// Título (textContent: texto seguro)
	textoDaJanela.textContent = texto;									// Texto (textContent: texto seguro)
	textoDaJanela.hidden = texto === "";								// Sem texto: some
	corpoDaJanela.replaceChildren();									// Esvazia o meio
	botoesDaJanela.replaceChildren();									// Esvazia os botões
	erroDaJanela.textContent = "";										// Sem aviso de problema
	erroDaJanela.hidden = true;											// Esconde o aviso
	janelaDaArvore.classList.toggle("janela-com-campo", comCampo === true);	// Com campo: no alto da tela (css/base.css)
	aoEnviarJanela = null;												// Nenhuma ação no Enter por enquanto
}

// Função que mostra um aviso de problema dentro da janelinha (o campo de nome, se houver, fica com a borda âmbar)
function mostrarErroDaJanela(texto) {
	erroDaJanela.textContent = texto;									// Texto do aviso
	erroDaJanela.hidden = false;										// Mostra o aviso
	const campo = corpoDaJanela.querySelector(".campo");				// O campo de nome (ou null)
	if (campo) campo.setAttribute("aria-invalid", "true");				// Borda âmbar e aviso para os leitores de tela
}

// Função que monta o rótulo e o campo de nome da janelinha (pasta ou arquivo); digitar apaga o aviso de problema
function montarCampoDaJanela(rotuloTexto, valor) {
	const rotulo = document.createElement("label");						// Rótulo do campo
	rotulo.className = "campo-rotulo";									// O CSS desenha o rótulo (css/base.css)
	rotulo.htmlFor = "janela-campo";									// Liga o rótulo ao campo
	rotulo.textContent = rotuloTexto;									// Texto do rótulo
	const campo = document.createElement("input");						// Campo do nome
	campo.type = "text";												// Texto de uma linha
	campo.id = "janela-campo";											// Id que o rótulo usa
	campo.className = "campo";											// O CSS desenha o campo (css/base.css)
	campo.maxLength = TAMANHO_MAXIMO_NOME_DE_PASTA;						// Limite de letras
	campo.autocomplete = "off";											// Sem sugestões do navegador
	campo.spellcheck = false;											// Sem sublinhado de correção
	campo.enterKeyHint = "done";										// O Enter do teclado do celular mostra "Concluir"
	campo.setAttribute("aria-describedby", "janela-erro");				// O aviso de problema faz parte da descrição do campo
	campo.value = valor;												// Nome atual (ou vazio)
	campo.addEventListener("input", function () {						// Ao digitar
		campo.removeAttribute("aria-invalid");							// Tira a borda âmbar...
		erroDaJanela.hidden = true;										// ...e o aviso
	});
	corpoDaJanela.append(rotulo, campo);								// Coloca o rótulo e o campo
	return campo;														// Campo pronto
}

// Função que cria um botão da janelinha; "classes" são as classes do CSS e "tipo" é "button" (padrão) ou "submit" (o Enter aciona)
function criarBotaoDaJanela(rotulo, classes, tipo) {
	const botao = document.createElement("button");						// Botão
	botao.type = tipo || "button";										// Tipo do botão
	botao.className = classes;											// Classes do CSS
	botao.textContent = rotulo;											// Texto do botão (textContent: texto seguro)
	return botao;														// Botão pronto
}

// Função que abre a janelinha, se ela ainda não estiver aberta
function abrirJanela() {
	if (janelaDaArvore.open) return;									// Já está aberta (só o conteúdo mudou)
	focoAoFecharJanela = null;											// Começa sem pedido de foco
	janelaDaArvore.showModal();											// Abre travando a página de trás (o navegador cuida do foco e do Esc)
}

// Função que fecha a janelinha; "foco" (opcional) diz quem recebe o foco depois, como em focarNaArvore
function fecharJanela(foco) {
	focoAoFecharJanela = foco || null;									// Guarda o pedido de foco (usado quando a janelinha terminar de fechar)
	if (janelaDaArvore.open) janelaDaArvore.close();					// Fecha
}

// Quando a janelinha termina de fechar (por qualquer motivo, até com Esc): se alguém pediu o foco para um item, dá o foco a ele
janelaDaArvore.addEventListener("close", function () {					// Evento disparado quando a janelinha fecha
	const foco = focoAoFecharJanela;									// O pedido
	focoAoFecharJanela = null;											// Pedido atendido
	if (foco) focarNaArvore(foco);										// Dá o foco ao item pedido
});

// Clique no fundo escuro (fora do conteúdo): fecha a janelinha
janelaDaArvore.addEventListener("click", function (evento) {			// Evento de clique
	if (evento.target === janelaDaArvore) fecharJanela();				// O alvo é a própria janelinha só quando o clique foi no fundo
});

// Enter no campo de nome (ou clique no botão principal): executa a ação da janelinha, se houver
formularioDaJanela.addEventListener("submit", function (evento) {		// Evento de envio do formulário
	evento.preventDefault();											// Impede o navegador de fechar a janelinha por conta própria
	if (aoEnviarJanela) aoEnviarJanela();								// Executa a ação
});

/* ---------- Ações: criar ---------- */
// Função que cria uma nota na pasta pedida (null: fora de qualquer pasta) e a abre para o usuário trocar o nome
function criarNovaNota(pastaId) {
	let nota = null;													// Nota criada
	// O localStorage pode recusar a gravação (por exemplo, se estiver cheio)
	try {
		nota = criarNota(arvorePlanetaId, pastaId, NOME_NOVA_NOTA, "");	// Cria a nota (função do dados.js)
	} catch (erro) {
		arvoreAcoes.avisar("Não foi possível criar a nota (armazenamento cheio?)");	// Avisa o problema
		return;															// Para aqui
	}
	// A pasta pode ter sido apagada em outra aba
	if (!nota) {
		arvoreAcoes.avisar("Não foi possível criar a nota aqui.");		// Avisa o problema
		desenharArvore();												// Mostra a árvore como está de verdade
		return;															// Para aqui
	}
	if (pastaId) abrirPastasAteAqui(pastaId);							// A pasta de destino fica aberta, para a nota nova aparecer
	arvoreAcoes.abrir("nota", nota.id, { novo: true });					// Abre a nota (o anotacao.js leva o cursor para o nome, já selecionado)
}

// Função que abre a janelinha do nome de uma pasta: config.pastaId renomeia essa pasta; config.paiId cria uma pasta nova dentro dessa pasta (null: fora de qualquer pasta)
function abrirNomeDaPasta(config) {
	const renomear = Boolean(config.pastaId);							// É para renomear (e não para criar)?
	const dados = carregar();											// Tudo o que está salvo
	const pastaAtual = renomear ? dados.pastas.find(function (p) { return p.id === config.pastaId; }) : null;	// A pasta que será renomeada
	if (renomear && !pastaAtual) {										// A pasta sumiu (apagada em outra aba)
		fecharJanela();													// Fecha a janelinha
		desenharArvore();												// Mostra a árvore como está de verdade
		return;															// Para aqui
	}
	const pastaDeCima = config.paiId ? dados.pastas.find(function (p) { return p.id === config.paiId; }) : null;	// A pasta de cima de uma subpasta nova (para dizer onde ela vai entrar)
	prepararJanela(renomear ? "Renomear pasta" : (config.paiId ? "Nova subpasta" : "Nova pasta"), renomear ? "" : (pastaDeCima ? "Dentro de “" + pastaDeCima.nome + "”" : "Fora de qualquer pasta"), true);	// Título conforme o que vai acontecer e, numa pasta nova, onde ela vai entrar
	const campo = montarCampoDaJanela("Nome da pasta", renomear ? pastaAtual.nome : "");	// Rótulo e campo (nome atual, ou vazio para uma pasta nova)
	const cancelar = criarBotaoDaJanela("Cancelar", "botao-secundario", "button");	// Botão "Cancelar"
	cancelar.addEventListener("click", function () { fecharJanela(renomear ? { tipo: "pasta", id: config.pastaId, mais: true } : null); });	// Fecha sem fazer nada
	botoesDaJanela.append(cancelar, criarBotaoDaJanela(renomear ? "Salvar" : "Criar", "botao-principal", "submit"));	// Botões Cancelar e Salvar/Criar
	aoEnviarJanela = function () {										// O que o Enter faz
		const nome = campo.value.trim();								// Nome sem espaços nas pontas
		if (nome === "") {												// Nome vazio não vale
			mostrarErroDaJanela("Escreva um nome.");					// Avisa (o mesmo texto das janelinhas do Universo)
			campo.focus();												// Volta ao campo
			return;														// Para aqui
		}
		let pasta = null;												// Pasta criada ou renomeada
		// O localStorage pode recusar a gravação
		try {
			pasta = renomear ? atualizarPasta(config.pastaId, nome) : criarPasta(arvorePlanetaId, config.paiId || null, nome);	// Renomeia ou cria (funções do dados.js)
		} catch (erro) {
			mostrarErroDaJanela("Não foi possível salvar (armazenamento cheio?).");	// Avisa o problema
			return;														// Para aqui
		}
		if (!pasta) {													// O dados.js recusou (a pasta de cima sumiu ou passou do limite de níveis)
			mostrarErroDaJanela("Não foi possível salvar a pasta aqui.");	// Avisa o problema
			return;														// Para aqui
		}
		if (!renomear) {												// Pasta nova
			if (pasta.paiId) pastasAbertas.add(pasta.paiId);			// A pasta de cima fica aberta, para a nova aparecer
			pastasAbertas.add(pasta.id);								// A pasta nova já nasce aberta
			guardarPastasAbertas();										// Lembra das pastas abertas
		}
		fecharJanela();													// Fecha a janelinha
		desenharArvore({ tipo: "pasta", id: pasta.id });				// Redesenha e devolve o foco à pasta
	};
	abrirJanela();														// Mostra a janelinha
	campo.focus();														// Cursor no campo
	campo.select();														// Nome atual selecionado: dá para digitar por cima
}

// Função que abre a janelinha de renomear um arquivo (mesma cara da janelinha do nome da pasta)
function abrirNomeDoArquivo(arquivoId) {
	const arquivo = carregar().arquivos.find(function (a) { return a.id === arquivoId; });	// O arquivo
	if (!arquivo) {														// Sumiu (apagado em outra aba)
		fecharJanela();													// Fecha a janelinha
		desenharArvore();												// Mostra a árvore como está de verdade
		return;															// Para aqui
	}
	prepararJanela("Renomear arquivo", "", true);						// Título (com campo: no alto da tela do celular)
	const campo = montarCampoDaJanela("Nome do arquivo", arquivo.nome);	// Rótulo e campo, com o nome atual (o limite de letras é o mesmo das pastas)
	const cancelar = criarBotaoDaJanela("Cancelar", "botao-secundario", "button");	// Botão "Cancelar"
	cancelar.addEventListener("click", function () { fecharJanela({ tipo: "arquivo", id: arquivoId, mais: true }); });	// Fecha sem fazer nada
	botoesDaJanela.append(cancelar, criarBotaoDaJanela("Salvar", "botao-principal", "submit"));	// Botões Cancelar e Salvar
	aoEnviarJanela = function () {										// O que o Enter faz
		const nome = campo.value.trim();								// Nome sem espaços nas pontas
		if (nome === "") {												// Nome vazio não vale
			mostrarErroDaJanela("Escreva um nome.");					// Avisa
			campo.focus();												// Volta ao campo
			return;														// Para aqui
		}
		let renomeado = null;											// Ficha renomeada
		// O localStorage pode recusar a gravação
		try {
			renomeado = atualizarArquivo(arquivoId, nome);				// Renomeia (função do dados.js)
		} catch (erro) {
			mostrarErroDaJanela("Não foi possível salvar (armazenamento cheio?).");	// Avisa o problema
			return;														// Para aqui
		}
		if (!renomeado) {												// Sumiu enquanto a janelinha estava aberta
			mostrarErroDaJanela("Este arquivo não existe mais.");		// Avisa o problema
			return;														// Para aqui
		}
		fecharJanela();													// Fecha a janelinha
		desenharArvore({ tipo: "arquivo", id: arquivoId });				// Redesenha e devolve o foco ao arquivo
	};
	abrirJanela();														// Mostra a janelinha
	campo.focus();														// Cursor no campo
	campo.setSelectionRange(0, campo.value.replace(/\.[A-Za-z0-9]{1,5}$/, "").length);	// Seleciona o nome sem a extensão (dá para digitar por cima sem perder o ".pdf")
}

/* ---------- Ações: mover ---------- */
// Função que lista os lugares para onde dá para mover: primeiro "fora de qualquer pasta" e depois todas as pastas, em ordem de árvore, cada uma com o nível dela
function listarDestinos(mapas) {
	const destinos = [{ id: null, nome: "Fora de qualquer pasta", nivel: 0 }];	// Primeiro lugar: fora de qualquer pasta
	function descer(paiId, nivel) {										// Função que acrescenta as pastas de um lugar e, dentro de cada uma, as pastas dela
		if (nivel > PROFUNDIDADE_MAXIMA_DE_PASTAS + 1) return;			// Proteção: os dados nunca passam do limite de níveis
		(mapas.pastasPorPai.get(paiId) || []).forEach(function (pasta) {	// Para cada pasta do lugar
			destinos.push({ id: pasta.id, nome: pasta.nome, nivel: nivel });	// Entra na lista
			descer(pasta.id, nivel + 1);								// Depois, as pastas de dentro dela
		});
	}
	descer(null, 1);													// Começa pelas pastas que ficam direto no planeta
	return destinos;													// Lugares em ordem
}

// Função que abre a janelinha do "mover para…" de uma pasta, de uma nota ou de um arquivo
function abrirMover(tipo, id) {
	const mapas = montarMapas();										// Dados organizados
	const lista = tipo === "arquivo" ? mapas.dados.arquivos : mapas.dados.notas;	// Onde procurar uma nota ou um arquivo
	const item = tipo === "pasta" ? mapas.pastasPorId.get(id) : lista.find(function (x) { return x.id === id; });	// O que será movido
	if (!item) {														// Sumiu (apagado em outra aba)
		fecharJanela();													// Fecha a janelinha
		desenharArvore();												// Mostra a árvore como está de verdade
		return;															// Para aqui
	}
	const lugarAtual = (tipo === "pasta" ? item.paiId : item.pastaId) || null;	// Onde o item está agora (null: fora de qualquer pasta)
	const proibidas = tipo === "pasta" ? idsDaPastaEDescendentes(mapas.dados, id) : new Set();	// Uma pasta não pode ir para dentro dela mesma nem das pastas dela
	const altura = tipo === "pasta" ? alturaDaPasta(mapas.dados, id) : 0;	// Quantos níveis a pasta ocupa com o que há dentro dela
	prepararJanela("Mover para…", "“" + item.nome + "”");				// Título e nome do item
	const lugares = document.createElement("ul");						// Lista de lugares
	lugares.className = "janela-destinos";								// O CSS tira os marcadores e limita a altura
	listarDestinos(mapas).forEach(function (destino) {					// Para cada lugar possível
		const li = document.createElement("li");						// Item da lista
		const botao = criarBotaoDaJanela("", "janela-destino", "button");	// Botão do lugar (uma linha da lista)
		botao.style.setProperty("--nivel", String(destino.nivel));		// Recuo pelo nível da pasta
		const nome = document.createElement("span");					// Nome do lugar
		nome.className = "janela-destino-nome";							// O CSS corta nomes longos
		nome.textContent = destino.nome;								// Nome (textContent: texto seguro)
		botao.appendChild(nome);										// Coloca o nome no botão
		const pastaDestino = destino.id === null ? null : mapas.pastasPorId.get(destino.id);	// A pasta de destino (null: fora de qualquer pasta)
		const eAqui = destino.id === lugarAtual;						// O item já está neste lugar?
		const cabe = !(tipo === "pasta" && pastaDestino && profundidadeDaPasta(mapas.dados, pastaDestino) + altura > PROFUNDIDADE_MAXIMA_DE_PASTAS);	// A pasta, com o que há dentro dela, cabe neste lugar sem passar do limite de níveis?
		if (eAqui) {													// Lugar atual
			botao.disabled = true;										// Não há o que mover
			const aqui = document.createElement("span");				// Etiqueta
			aqui.className = "janela-destino-aqui";						// O CSS deixa a etiqueta discreta
			aqui.textContent = "aqui";									// Texto da etiqueta
			botao.appendChild(aqui);									// Coloca a etiqueta
		} else if (destino.id !== null && proibidas.has(destino.id)) {	// A própria pasta ou uma pasta de dentro dela
			botao.disabled = true;										// Não dá
			botao.title = "Uma pasta não pode ir para dentro dela mesma";	// Explica
		} else if (!cabe) {												// Passaria do limite de níveis
			botao.disabled = true;										// Não dá
			botao.title = "Não cabe: passaria do limite de níveis";		// Explica
		} else {														// Lugar possível
			botao.addEventListener("click", function () {				// Clique: move
				let resultado = null;									// Item movido
				// O localStorage pode recusar a gravação
				try {
					if (tipo === "pasta") resultado = moverPasta(id, destino.id);	// Move a pasta (função do dados.js)
					else if (tipo === "arquivo") resultado = moverArquivo(id, destino.id);	// Move o arquivo (função do dados.js)
					else resultado = moverNota(id, destino.id);			// Move a nota (função do dados.js)
				} catch (erro) {
					mostrarErroDaJanela("Não foi possível mover (armazenamento cheio?).");	// Avisa o problema
					return;												// Para aqui
				}
				if (!resultado) {										// O dados.js recusou (o lugar sumiu ou não serve mais)
					mostrarErroDaJanela("Não foi possível mover para esse lugar.");	// Avisa o problema
					return;												// Para aqui
				}
				if (destino.id) abrirPastasAteAqui(destino.id);			// A pasta de destino fica aberta, para o item aparecer
				fecharJanela();											// Fecha a janelinha
				desenharArvore({ tipo: tipo, id: id });					// Redesenha e devolve o foco ao item
			});
		}
		li.appendChild(botao);											// Coloca o botão no item
		lugares.appendChild(li);										// Coloca o item na lista
	});
	corpoDaJanela.appendChild(lugares);									// Coloca a lista na janelinha
	const cancelar = criarBotaoDaJanela("Cancelar", "botao-secundario", "button");	// Botão "Cancelar"
	cancelar.addEventListener("click", function () { fecharJanela({ tipo: tipo, id: id, mais: true }); });	// Fecha sem mover
	botoesDaJanela.appendChild(cancelar);								// Coloca o botão
	abrirJanela();														// Mostra a janelinha
	const primeiro = lugares.querySelector("button:not(:disabled)");	// Primeiro lugar que dá para escolher
	if (primeiro) primeiro.focus();										// Foco nele
}

/* ---------- Ações: menu de cada item ---------- */
// Função que abre a janelinha de ações de uma pasta, de uma nota ou de um arquivo
function abrirAcoes(tipo, id) {
	const dados = carregar();											// Tudo o que está salvo
	const listas = { pasta: dados.pastas, nota: dados.notas, arquivo: dados.arquivos };	// Onde procurar cada tipo
	const item = listas[tipo].find(function (x) { return x.id === id; });	// O item
	if (!item) {														// Sumiu (apagado em outra aba)
		desenharArvore();												// Mostra a árvore como está de verdade
		return;															// Para aqui
	}
	const titulos = { pasta: "Pasta", nota: "Nota", arquivo: "Arquivo" };	// Título de cada tipo
	prepararJanela(titulos[tipo], "“" + item.nome + "”");				// Título e nome do item
	const lista = document.createElement("div");						// Lista de botões
	lista.className = "janela-acoes";									// O CSS empilha os botões
	const acoes = [];													// Ações possíveis: { rotulo, fazer, perigo, desativada, dica }
	if (tipo === "pasta") {												// Ações só das pastas
		acoes.push({ rotulo: "Nova nota aqui", fazer: function () { fecharJanela(); fecharPainelDasPastas(); criarNovaNota(id); } });	// Fecha o painel e cria uma nota dentro da pasta
		const semEspaco = profundidadeDaPasta(dados, item) >= PROFUNDIDADE_MAXIMA_DE_PASTAS;	// A pasta já está no último nível?
		acoes.push({ rotulo: "Nova subpasta aqui", desativada: semEspaco, dica: "Esta pasta já está no último nível", fazer: function () { abrirNomeDaPasta({ paiId: id }); } });	// Cria uma pasta dentro da pasta
		acoes.push({ rotulo: "Anexar arquivos aqui", fazer: function () { fecharJanela(); escolherArquivos({ pastaId: id, inserir: false }); } });	// Anexa arquivos dentro da pasta (função do anexos.js)
		acoes.push({ rotulo: "Renomear", fazer: function () { abrirNomeDaPasta({ pastaId: id }); } });	// Troca o nome da pasta
	} else if (tipo === "arquivo") {									// Ações só dos arquivos
		acoes.push({ rotulo: "Abrir", fazer: function () { fecharJanela(); abrirVisualizador(id); } });	// Abre o visualizador (função do anexos.js)
		acoes.push({ rotulo: "Inserir no texto", fazer: function () { fecharJanela(); fecharPainelDasPastas(); arvoreAcoes.inserirAnexo(id); } });	// Fecha o painel (para o texto aparecer) e põe a referência no texto aberto
		acoes.push({ rotulo: "Renomear", fazer: function () { abrirNomeDoArquivo(id); } });	// Troca o nome do arquivo
	} else {															// Ações só das notas
		acoes.push({ rotulo: "Renomear", fazer: function () { fecharJanela(); fecharPainelDasPastas(); arvoreAcoes.abrir("nota", id, { renomear: true }); } });	// Fecha o painel e abre a nota com o cursor no nome
	}
	acoes.push({ rotulo: "Mover para…", fazer: function () { abrirMover(tipo, id); } });	// Escolhe outra pasta
	const rotulosDeApagar = { pasta: "Apagar pasta", nota: "Apagar nota", arquivo: "Apagar arquivo" };	// Texto do botão de apagar de cada tipo
	acoes.push({ rotulo: rotulosDeApagar[tipo], perigo: true, fazer: function () { fecharJanela(); arvoreAcoes.apagar(tipo, id); } });	// Apaga (o aviso "Desfazer" traz de volta)
	acoes.forEach(function (acao) {										// Para cada ação
		const botao = criarBotaoDaJanela(acao.rotulo, "menu-item janela-acao" + (acao.perigo ? " menu-perigo" : ""), "button");	// Botão da ação: uma linha inteira, como os itens do menu ⋯ (css/base.css); apagar em vermelho
		botao.disabled = Boolean(acao.desativada);						// Ação impossível: desligada
		if (acao.desativada) botao.title = acao.dica;					// Explica por que está desligada
		botao.addEventListener("click", acao.fazer);					// Clique: executa
		lista.appendChild(botao);										// Coloca o botão
	});
	corpoDaJanela.appendChild(lista);									// Coloca os botões na janelinha
	const fechar = criarBotaoDaJanela("Fechar", "botao-secundario", "button");	// Botão "Fechar"
	fechar.addEventListener("click", function () { fecharJanela({ tipo: tipo, id: id, mais: true }); });	// Fecha e devolve o foco ao botão de ações
	botoesDaJanela.appendChild(fechar);									// Coloca o botão
	abrirJanela();														// Mostra a janelinha
	lista.querySelector("button:not(:disabled)").focus();				// Foco na primeira ação
}

/* ---------- Eventos da árvore ---------- */
// Função que abre ou fecha uma pasta (só isso: para criar dentro dela, use os três pontinhos)
function alternarPasta(pastaId) {
	if (pastasAbertas.has(pastaId)) pastasAbertas.delete(pastaId);		// Estava aberta: fecha
	else pastasAbertas.add(pastaId);									// Estava fechada: abre
	guardarPastasAbertas();												// Lembra das pastas abertas
	desenharArvore({ tipo: "pasta", id: pastaId });						// Redesenha e devolve o foco à pasta
}

// Clique na árvore: três pontinhos abrem as ações; pasta abre ou fecha; planeta e notas abrem na própria página (com Ctrl, Shift ou o botão do meio, o navegador abre o link do jeito dele)
listaDaArvore.addEventListener("click", function (evento) {				// Evento de clique em qualquer lugar da árvore
	const mais = evento.target.closest(".arvore-mais");					// Clicou nos três pontinhos?
	if (mais) {															// Sim
		abrirAcoes(mais.dataset.tipo, mais.dataset.id);					// Abre as ações do item
		return;															// Nada mais a fazer
	}
	const nome = evento.target.closest(".arvore-nome");					// Clicou no nome de um item?
	if (!nome) return;													// Não: nada a fazer
	if (nome.dataset.tipo === "pasta") {								// Pasta
		alternarPasta(nome.dataset.id);									// Abre ou fecha
		return;															// Nada mais a fazer
	}
	if (nome.dataset.tipo === "arquivo") {								// Arquivo
		abrirVisualizador(nome.dataset.id);								// Abre o visualizador (função do anexos.js)
		return;															// Nada mais a fazer
	}
	if (evento.button !== 0 || evento.ctrlKey || evento.shiftKey || evento.altKey || evento.metaKey) return;	// Clique especial (nova aba, por exemplo): o navegador cuida
	evento.preventDefault();											// Impede o navegador de abrir o link por conta própria (a página não recarrega)
	const noPainel = painelDasPastas.open;								// Escolhido no painel (telas estreitas)?
	fecharPainelDasPastas();											// O painel fecha para o texto aparecer (o foco volta ao botão "Pastas e notas")
	arvoreAcoes.abrir(nome.dataset.tipo, nome.dataset.id);				// Abre o planeta ou a nota na página
	if (!noPainel) focarNaArvore({ tipo: nome.dataset.tipo, id: nome.dataset.id });	// Barra lateral: a árvore foi redesenhada e o foco volta ao item escolhido (quem usa o teclado não perde o lugar)
});

// Botão direito (ou toque longo) numa pasta ou nota: abre as ações dela, como os três pontinhos
listaDaArvore.addEventListener("contextmenu", function (evento) {		// Evento do menu de contexto
	const nome = evento.target.closest(".arvore-linha") ? evento.target.closest(".arvore-linha").querySelector(".arvore-nome") : null;	// O nome do item da linha clicada
	if (!nome || nome.dataset.tipo === "planeta") return;				// Fora de um item, ou no planeta (ele não tem ações): o navegador mostra o menu dele
	evento.preventDefault();											// Impede o menu do navegador
	abrirAcoes(nome.dataset.tipo, nome.dataset.id);						// Abre as ações do item
});

// Botão "+ Nota": cria uma nota fora das pastas (para criar numa pasta, use os três pontinhos dela)
botaoNovaNota.addEventListener("click", function () {					// Evento de clique
	fecharPainelDasPastas();											// O painel fecha: a nota nova aparece com o nome selecionado
	criarNovaNota(null);												// Cria e abre a nota
});

// Botão "+ Pasta": pede o nome e cria uma pasta fora das pastas
botaoNovaPasta.addEventListener("click", function () {					// Evento de clique
	abrirNomeDaPasta({ paiId: null });									// Abre a janelinha do nome (por cima do painel)
});

// Botão "+ Arquivo": anexa imagens ou PDFs fora das pastas (sem pôr a referência no texto)
botaoNovoArquivo.addEventListener("click", function () {				// Evento de clique
	escolherArquivos({ pastaId: null, inserir: false });				// Abre o seletor de arquivos (função do anexos.js)
});

/* ---------- Painel (telas estreitas) e barra lateral (telas largas) ---------- */
// Função que põe as pastas e notas no lugar certo para a largura da tela: na barra lateral fixa (larga) ou dentro do painel (estreita)
function posicionarPastas() {
	const larga = TELA_LARGA.matches;									// Tela larga?
	const focado = document.activeElement;								// Quem tem o foco agora
	const tinhaFoco = conteudoDasPastas.contains(focado);				// O foco estava nas pastas e notas? (mudar de lugar faz perder o foco)
	if (larga && painelDasPastas.open) painelDasPastas.close();			// Alargou com o painel aberto: fecha o painel (a barra lateral toma o lugar dele)
	(larga ? barraLateral : painelDasPastas).appendChild(conteudoDasPastas);	// Muda de lugar
	barraLateral.hidden = !larga;										// Barra lateral só nas telas largas
	botaoAbrirPastas.hidden = larga;									// O botão da página só nas estreitas
	botaoFecharPastas.hidden = larga;									// O "Fechar" só no painel
	if (tinhaFoco) {													// O foco estava lá
		if (larga) focado.focus({ preventScroll: true });				// Barra lateral à vista: devolve o foco ao mesmo lugar
		else botaoAbrirPastas.focus({ preventScroll: true });			// Painel fechado: o foco vai para o botão que o abre
	}
	if (arvorePlanetaId !== null) desenharArvore();						// O título muda conforme o lugar
	acertarLugarDoDesfazer();											// O aviso "Desfazer" muda de lugar junto
}

// Função que põe o aviso "Desfazer" onde ele não cobre nada: na barra lateral (tela larga), no painel aberto (que cobre a página) ou preso ao pé da tela
function acertarLugarDoDesfazer() {
	mudarLugarDoDesfazer(TELA_LARGA.matches ? barraLateral : (painelDasPastas.open ? painelDasPastas : document.body));	// Função do desfazer.js
}

// Função que abre o painel das pastas e notas (telas estreitas) com o foco no item aberto (a árvore rola até ele)
function abrirPainelDasPastas() {
	if (TELA_LARGA.matches || painelDasPastas.open) return;				// Tela larga (a barra lateral já está à vista) ou já aberto
	avisoDasPastas.hidden = true;										// Sem o aviso da vez anterior
	painelDasPastas.showModal();										// Abre por cima da página (o navegador cuida do foco; o Esc e o voltar do Android fecham)
	botaoAbrirPastas.setAttribute("aria-expanded", "true");				// Avisa os leitores de tela
	acertarLugarDoDesfazer();											// Se o aviso "Desfazer" está à mostra, ele passa para o pé do painel
	focarNaArvore(itemAbertoNaArvore);									// Foco no item aberto, à vista
}

// Função que fecha o painel, se estiver aberto (o navegador devolve o foco ao botão "Pastas e notas")
function fecharPainelDasPastas() {
	if (painelDasPastas.open) painelDasPastas.close();					// Fecha
}

// Função que repete no painel um aviso da página, se o painel estiver aberto (ele cobre a linha embaixo do nome, onde os avisos aparecem); "aviso" true destaca (algo deu errado)
function avisarNasPastas(texto, aviso) {
	if (!painelDasPastas.open) return;									// Painel fechado (ou tela larga): a linha embaixo do nome já está à vista
	avisoDasPastas.hidden = texto === "";								// Sem texto: some
	avisoDasPastas.textContent = texto;									// Texto (textContent: texto seguro)
	avisoDasPastas.classList.toggle("aviso", Boolean(aviso));			// O CSS destaca os avisos de problema
}

// Botão "Pastas e notas": abre o painel
botaoAbrirPastas.addEventListener("click", abrirPainelDasPastas);		// Evento de clique

// Botão "Fechar" do painel
botaoFecharPastas.addEventListener("click", fecharPainelDasPastas);		// Evento de clique

// Quando o painel fecha (por qualquer motivo, até com o Esc ou o voltar do Android): avisa os leitores de tela
painelDasPastas.addEventListener("close", function () {					// Evento disparado quando o painel fecha
	botaoAbrirPastas.setAttribute("aria-expanded", "false");			// Painel fechado
	acertarLugarDoDesfazer();											// O aviso "Desfazer" volta para o pé da tela
});

// Toque no fundo escurecido, acima do painel: fecha
painelDasPastas.addEventListener("click", function (evento) {			// Evento de clique
	if (evento.target === painelDasPastas) fecharPainelDasPastas();		// O alvo é o próprio painel só quando o toque foi no fundo
});

// Quando a tela passa de larga para estreita (ou o contrário, ao girar o tablet ou mudar o tamanho da janela): as pastas e notas mudam de lugar
TELA_LARGA.addEventListener("change", posicionarPastas);				// Evento disparado quando a largura cruza o limite

/* ---------- Funções para o anotacao.js ---------- */
// Função que liga as pastas e notas a um planeta; "acoes" são as funções do anotacao.js chamadas daqui: abrir(tipo, id, opcoes), apagar(tipo, id), avisar(texto) e inserirAnexo(id)
function iniciarArvore(planetaId, acoes) {
	arvorePlanetaId = planetaId;										// Planeta da árvore
	arvoreAcoes = acoes;												// Funções do anotacao.js
	posicionarPastas();													// Barra lateral (tela larga) ou painel (tela estreita)
}

// Função que avisa a árvore qual item está aberto na página (tipo "planeta" ou "nota") e a redesenha (as pastas até uma nota ficam abertas, para ela aparecer)
function selecionarNaArvore(tipo, id) {
	itemAbertoNaArvore = { tipo: tipo, id: id };						// Guarda o item aberto
	if (tipo === "nota") {												// Uma nota está aberta
		const nota = carregar().notas.find(function (n) { return n.id === id; });	// A nota
		if (nota && nota.pastaId) abrirPastasAteAqui(nota.pastaId);		// As pastas até ela ficam abertas
	}
	desenharArvore();													// Redesenha a árvore
}

// Função que dá o foco à anotação principal (o planeta) nas pastas e notas, ou ao botão que abre o painel quando ele está fechado (usada depois de apagar algo)
function focarNoPlanetaDaArvore() {
	devolverFocoAArvore({ tipo: "planeta", id: arvorePlanetaId });		// Foco no planeta da árvore (ou no botão do painel)
}

// Função que redesenha a árvore (depois de um nome mudar ou de algo ser apagado)
function atualizarArvore() {
	desenharArvore();													// Redesenha a árvore
}