/* Interpretador de Markdown da anotação: transforma o texto em elementos da página (títulos, listas, negrito...) sem usar innerHTML; todo texto entra como texto puro, então nenhum HTML digitado na anotação é executado */

/* ---------- Limites e padrões ---------- */
const MD_TAMANHO_MAXIMO = 50000;										// Textos maiores que isso (em letras) aparecem sem formatação, para a página não travar
const MD_NIVEL_MAXIMO = 8;												// Quantas caixas dentro de caixas (citações, listas, links) são interpretadas; o resto vira texto
const MD_ALCANCE = 1000;												// Quanto uma busca (de um colchete, de um parêntese...) anda antes de desistir
const MD_MAXIMO_DE_PEDACOS = 5000;										// Acima disso, um parágrafo não resolve negrito e itálico (evita lentidão)
const MD_PONTUACAO = /[\p{P}\p{S}]/u;									// Sinal de pontuação ou símbolo (entra nas regras de negrito e itálico)
const MD_ESCAPAVEL = /[!-\/:-@\[-`{-~]/;								// Sinais que a barra invertida "\" consegue proteger
const MD_ENDERECO_SEGURO = /^(?:https?:\/\/|mailto:|tel:)/i;			// Únicos endereços que viram link (nada de javascript:, data: etc.)
const MD_RE_TITULO = /^ {0,3}(#{1,6})(?:[ \t]|$)/;						// Linha de título: de 1 a 6 "#" e um espaço
const MD_RE_CERCA = /^ {0,3}(`{3,}|~{3,})(.*)$/;						// Linha que abre (ou fecha) um bloco de código: três crases ou três "~"
const MD_RE_ITEM = /^( *)([-*+]|\d{1,9}[.)])( +|$)/;					// Começo de item de lista: marcador ("-", "*", "+", "1." ou "1)") e espaço
const MD_RE_TAREFA = /^\[([ xX])\](?:[ \t]+|$)/;						// Começo de tarefa dentro do item: "[ ]" ou "[x]"
const MD_RE_SEPARADOR = /^:?-+:?$/;										// Célula da linha que separa o cabeçalho da tabela ("---", ":--", "--:", ":-:")

/* ---------- Funções de apoio para as linhas ---------- */
// Função que troca os tabs do começo da linha por espaços (para medir o recuo)
function mdExpandirTabs(linha) {
	const recuo = /^[ \t]*/.exec(linha)[0];								// Espaços e tabs do começo
	if (!recuo.includes("\t")) return linha;							// Sem tabs: nada a trocar
	let coluna = 0;														// Coluna onde o texto começa
	for (const c of recuo) coluna = c === "\t" ? (Math.floor(coluna / 4) + 1) * 4 : coluna + 1;	// Cada tab vai até o próximo múltiplo de 4
	return " ".repeat(coluna) + linha.slice(recuo.length);				// Recuo em espaços + o resto da linha
}

// Função que conta quantos espaços há no começo da linha
function mdRecuo(linha) {
	return /^ */.exec(linha)[0].length;									// Tamanho da sequência de espaços do começo
}

// Função que diz se a linha está em branco
function mdVazia(linha) {
	return linha.trim() === "";											// Só espaços (ou nada)
}

// Função que diz se a linha é uma linha horizontal ("---", "***" ou "___", com ou sem espaços entre os sinais)
function mdEhRegua(linha) {
	if (mdRecuo(linha) > 3) return false;								// Muito recuada: não vale
	const limpo = linha.replace(/[ \t]/g, "");							// Linha sem espaços
	return limpo.length >= 3 && /^(?:-+|\*+|_+)$/.test(limpo);			// Pelo menos 3 sinais, todos iguais
}

// Função que diz se a linha abre um bloco de código; devolve os dados da cerca ou null
function mdAbreCerca(linha) {
	const achado = MD_RE_CERCA.exec(linha);								// Tenta reconhecer a cerca
	if (!achado) return null;											// Não é cerca
	if (achado[1][0] === "`" && achado[2].includes("`")) return null;	// Crases com crases depois são código no meio da linha, não cerca
	return { marca: achado[1][0], tamanho: achado[1].length, recuo: mdRecuo(linha) };	// Sinal usado, quantos e o recuo
}

// Função que diz se a linha fecha o bloco de código aberto pela cerca recebida
function mdFechaCerca(linha, cerca) {
	const achado = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(linha);			// Só a cerca, sem mais nada
	return Boolean(achado) && achado[1][0] === cerca.marca && achado[1].length >= cerca.tamanho;	// Mesmo sinal e pelo menos do mesmo tamanho
}

// Função que diz se a linha começa um bloco novo (título, código, linha horizontal, citação ou lista); "interrompe" vale para quando já há um parágrafo aberto
function mdIniciaBloco(linha, interrompe) {
	if (MD_RE_TITULO.test(linha) || mdAbreCerca(linha) || mdEhRegua(linha) || /^ {0,3}>/.test(linha)) return true;	// Título, código, linha horizontal ou citação
	const item = MD_RE_ITEM.exec(linha);								// Tenta reconhecer um item de lista
	if (!item) return false;											// Não é item
	if (!interrompe) return true;										// Fora de parágrafo, qualquer item começa um bloco
	if (item[1].length > 3) return false;								// Muito recuado para interromper um parágrafo
	if (linha.slice(item[0].length).trim() === "") return false;		// Item vazio não interrompe parágrafo
	return !/\d/.test(item[2][0]) || parseInt(item[2], 10) === 1;		// Só marcadores e a lista que começa em 1 interrompem um parágrafo
}

/* ---------- Blocos ---------- */
// Função que lê a lista de linhas {t: texto, n: número da linha} e devolve os blocos (parágrafos, títulos, listas...); "nivel" conta quantas caixas já estão abertas
function mdLerBlocos(linhas, nivel) {
	const blocos = [];													// Blocos reconhecidos
	const aninhar = nivel < MD_NIVEL_MAXIMO;							// Ainda dá para abrir citações e listas dentro desta?
	let i = 0;															// Linha que está sendo lida
	while (i < linhas.length) {											// Enquanto houver linhas
		const t = linhas[i].t;											// Texto da linha
		const n = linhas[i].n;											// Número da linha no texto original
		if (mdVazia(t)) {												// Linha em branco: só separa os blocos
			i++;														// Segue
			continue;													// Próxima linha
		}

		// Bloco de código (entre duas cercas de crases ou de "~")
		const cerca = mdAbreCerca(t);									// A linha abre um bloco de código?
		if (cerca) {													// Abre
			const codigo = [];											// Linhas de dentro do bloco
			i++;														// Passa da cerca de abertura
			while (i < linhas.length && !mdFechaCerca(linhas[i].t, cerca)) {	// Até a cerca de fechamento (ou o fim do texto)
				codigo.push(linhas[i].t.replace(new RegExp("^ {0," + cerca.recuo + "}"), ""));	// Tira o recuo da cerca de cada linha
				i++;													// Próxima linha
			}
			i++;														// Passa da cerca de fechamento
			blocos.push({ tipo: "codigo", texto: codigo.join("\n"), n: n });	// Guarda o bloco de código
			continue;													// Próximo bloco
		}

		// Título: # (grande) até ###### (pequeno)
		const titulo = MD_RE_TITULO.exec(t);							// A linha é um título?
		if (titulo) {													// É
			let resto = t.replace(/^ {0,3}#{1,6}/, "").trim();			// Texto depois dos "#"
			let fim = resto.length;										// Onde o texto termina
			while (fim > 0 && resto[fim - 1] === "#") fim--;			// Anda para trás sobre "#" finais
			if (fim < resto.length && (fim === 0 || /[ \t]/.test(resto[fim - 1]))) resto = resto.slice(0, fim).trim();	// "# Título #": os "#" do fim são enfeite
			blocos.push({ tipo: "titulo", nivel: titulo[1].length, texto: resto, n: n });	// Guarda o título
			i++;														// Próxima linha
			continue;													// Próximo bloco
		}

		// Linha horizontal
		if (mdEhRegua(t)) {												// A linha é "---", "***" ou "___"?
			blocos.push({ tipo: "regua", n: n });						// Guarda a linha horizontal
			i++;														// Próxima linha
			continue;													// Próximo bloco
		}

		// Citação: linhas que começam com ">"
		if (aninhar && /^ {0,3}>/.test(t)) {							// A linha começa com ">"?
			const dentro = [];											// Linhas da citação, sem o ">"
			while (i < linhas.length) {									// Enquanto houver linhas
				const atual = linhas[i].t;								// Texto da linha
				if (/^ {0,3}>/.test(atual)) {							// Linha com ">"
					dentro.push({ t: atual.replace(/^ {0,3}> ?/, ""), n: linhas[i].n });	// Tira o ">" e guarda
				} else if (!mdVazia(atual) && dentro.length > 0 && !mdVazia(dentro[dentro.length - 1].t) && !mdIniciaBloco(atual, true)) {	// Linha sem ">" logo depois de texto: continua a citação
					dentro.push({ t: atual.trim(), n: linhas[i].n });	// Guarda como está
				} else {
					break;												// Acabou a citação
				}
				i++;													// Próxima linha
			}
			blocos.push({ tipo: "citacao", filhos: mdLerBlocos(dentro, nivel + 1), n: n });	// Guarda a citação (o que está dentro é lido como blocos também)
			continue;													// Próximo bloco
		}

		// Lista (com marcadores ou numerada)
		if (aninhar && MD_RE_ITEM.test(t)) {							// A linha começa um item de lista?
			const lista = mdLerLista(linhas, i, nivel);					// Lê a lista inteira
			blocos.push(lista.bloco);									// Guarda a lista
			i = lista.proximo;											// Continua depois dela
			continue;													// Próximo bloco
		}

		// Tabela: linha de cabeçalho com "|" e, logo abaixo, a linha de "---"
		if (i + 1 < linhas.length && t.includes("|")) {					// Pode ser uma tabela?
			const tabela = mdLerTabela(linhas, i);						// Tenta ler a tabela
			if (tabela) {												// É tabela
				blocos.push(tabela.bloco);								// Guarda a tabela
				i = tabela.proximo;										// Continua depois dela
				continue;												// Próximo bloco
			}
		}

		// Parágrafo: linhas seguidas, até uma linha em branco ou o começo de outro bloco
		const linhasDoParagrafo = [t.trim()];							// Linhas do parágrafo
		i++;															// Próxima linha
		while (i < linhas.length && !mdVazia(linhas[i].t) && !mdIniciaBloco(linhas[i].t, true)) {	// Enquanto a linha seguir o parágrafo
			linhasDoParagrafo.push(linhas[i].t.trim());					// Guarda a linha
			i++;														// Próxima linha
		}
		blocos.push({ tipo: "paragrafo", texto: linhasDoParagrafo.join("\n"), n: n });	// Guarda o parágrafo (as quebras de linha são mantidas)
	}
	return blocos;														// Todos os blocos
}

// Função que lê uma lista a partir da linha "inicio" e devolve o bloco e a linha onde ela termina
function mdLerLista(linhas, inicio, nivel) {
	const primeiro = MD_RE_ITEM.exec(linhas[inicio].t);					// Dados do primeiro item
	const recuoBase = primeiro[1].length;								// Recuo da lista
	const ordenada = /\d/.test(primeiro[2][0]);							// Lista numerada ("1.") ou com marcadores ("-")?
	const itens = [];													// Itens da lista
	let i = inicio;														// Linha que está sendo lida
	while (i < linhas.length) {											// Enquanto houver linhas
		let k = i;														// Procura o próximo item, pulando linhas em branco
		while (k < linhas.length && mdVazia(linhas[k].t)) k++;			// Pula as linhas em branco
		const marcador = k < linhas.length ? MD_RE_ITEM.exec(linhas[k].t) : null;	// A linha achada é um item?
		if (!marcador || /\d/.test(marcador[2][0]) !== ordenada || marcador[1].length > recuoBase + 3 || mdEhRegua(linhas[k].t)) break;	// Não é item desta lista: a lista acabou
		i = k;															// O item começa aqui
		const t = linhas[i].t;											// Texto da linha do item
		const colunaDoConteudo = marcador[1].length + marcador[2].length + (marcador[3].length >= 1 && marcador[3].length <= 4 ? marcador[3].length : 1);	// Coluna onde começa o texto do item (o que vem recuado até ela pertence ao item)
		const conteudo = [{ t: t.slice(Math.min(colunaDoConteudo, t.length)), n: linhas[i].n }];	// Linhas do item, sem o recuo (começa pelo texto da primeira linha)
		let j = i + 1;													// Próxima linha a examinar
		while (j < linhas.length) {										// Reúne as linhas que pertencem ao item
			const atual = linhas[j].t;									// Texto da linha
			if (mdVazia(atual)) {										// Linha em branco: o item só continua se a próxima linha com texto estiver recuada
				let depois = j + 1;										// Próxima linha com texto
				while (depois < linhas.length && mdVazia(linhas[depois].t)) depois++;	// Pula as linhas em branco
				if (depois < linhas.length && mdRecuo(linhas[depois].t) >= colunaDoConteudo) {	// A próxima linha com texto é do item
					for (; j < depois; j++) conteudo.push({ t: "", n: linhas[j].n });	// Guarda as linhas em branco
					continue;											// Examina a linha recuada
				}
				break;													// O item acabou
			}
			if (mdRecuo(atual) >= colunaDoConteudo) {					// Linha recuada: pertence ao item
				conteudo.push({ t: atual.slice(colunaDoConteudo), n: linhas[j].n });	// Guarda sem o recuo
				j++;													// Próxima linha
				continue;												// Examina a seguinte
			}
			if (!mdVazia(conteudo[conteudo.length - 1].t) && !mdIniciaBloco(atual, false)) {	// Linha sem recuo logo depois de texto: continua o texto do item
				conteudo.push({ t: atual.trim(), n: linhas[j].n });		// Guarda como está
				j++;													// Próxima linha
				continue;												// Examina a seguinte
			}
			break;														// O item acabou
		}
		const filhos = mdLerBlocos(conteudo, nivel + 1);				// O que está dentro do item (texto, listas dentro de listas, etc.)
		let tarefa = null;												// null: item comum; false: tarefa por fazer; true: tarefa feita
		if (filhos.length > 0 && filhos[0].tipo === "paragrafo") {		// O item começa por um parágrafo
			const caixa = MD_RE_TAREFA.exec(filhos[0].texto);			// O parágrafo começa com "[ ]" ou "[x]"?
			if (caixa) {												// É tarefa
				tarefa = caixa[1] !== " ";								// Feita se não for espaço
				filhos[0].texto = filhos[0].texto.slice(caixa[0].length);	// Tira o "[ ]" do texto
			}
		}
		itens.push({ filhos: filhos, tarefa: tarefa, n: linhas[i].n });	// Guarda o item (e a linha onde ele está no texto)
		i = j;															// Continua depois do item
	}
	return { bloco: { tipo: "lista", ordenada: ordenada, inicio: ordenada ? parseInt(primeiro[2], 10) : 1, itens: itens, n: linhas[inicio].n }, proximo: i };	// A lista e a linha onde ela termina
}

// Função que divide uma linha de tabela em células (separadas por "|"; "\|" é um "|" dentro da célula)
function mdDividirCelulas(linha) {
	let texto = linha.trim();											// Linha sem espaços nas pontas
	if (texto.startsWith("|")) texto = texto.slice(1);					// Tira o "|" do começo
	if (texto.endsWith("|") && !texto.endsWith("\\|")) texto = texto.slice(0, -1);	// Tira o "|" do fim
	const celulas = [];													// Células
	let atual = "";														// Célula que está sendo montada
	for (let i = 0; i < texto.length; i++) {							// Para cada letra
		if (texto[i] === "\\" && texto[i + 1] === "|") {				// "\|": um "|" que faz parte do texto
			atual += "|";												// Põe o "|" na célula
			i++;														// Pula a barra
		} else if (texto[i] === "|") {									// "|" solto: acabou a célula
			celulas.push(atual.trim());									// Guarda a célula
			atual = "";													// Começa outra
		} else {
			atual += texto[i];											// Letra comum
		}
	}
	celulas.push(atual.trim());											// Última célula
	return celulas;														// Todas as células
}

// Função que tenta ler uma tabela a partir da linha i; devolve o bloco e a linha onde ela termina, ou null se não for tabela
function mdLerTabela(linhas, i) {
	const cabecalho = mdDividirCelulas(linhas[i].t);					// Células do cabeçalho
	const linhaSeparadora = linhas[i + 1].t;							// Linha de baixo, que deve ser "| --- | --- |"
	if (!linhaSeparadora.includes("-") || !linhaSeparadora.includes("|")) return null;	// Sem "-" e "|": não é tabela
	const separadores = mdDividirCelulas(linhaSeparadora);				// Células da linha separadora
	if (separadores.length !== cabecalho.length || !separadores.every(function (c) { return MD_RE_SEPARADOR.test(c); })) return null;	// Precisa ter o mesmo número de colunas e só "---" (com ":" opcionais)
	const alinhamentos = separadores.map(function (c) {					// Alinhamento de cada coluna
		if (c.startsWith(":") && c.endsWith(":")) return "center";		// ":-:" centralizado
		if (c.endsWith(":")) return "right";							// "--:" à direita
		if (c.startsWith(":")) return "left";							// ":--" à esquerda
		return "";														// Sem alinhamento marcado
	});
	const corpo = [];													// Linhas da tabela (sem o cabeçalho)
	let j = i + 2;														// Linha depois do separador
	while (j < linhas.length && !mdVazia(linhas[j].t) && linhas[j].t.includes("|") && !mdIniciaBloco(linhas[j].t, true)) {	// Enquanto a linha for da tabela
		const celulas = mdDividirCelulas(linhas[j].t);					// Células da linha
		while (celulas.length < cabecalho.length) celulas.push("");		// Completa as que faltam
		corpo.push(celulas.slice(0, cabecalho.length));					// Guarda sem as que sobram
		j++;															// Próxima linha
	}
	return { bloco: { tipo: "tabela", cabecalho: cabecalho, alinhamentos: alinhamentos, corpo: corpo, n: linhas[i].n }, proximo: j };	// A tabela e a linha onde ela termina
}

/* ---------- Texto dentro dos blocos (negrito, itálico, código, links) ---------- */
// Função que pula espaços e quebras de linha a partir da posição k (no máximo MD_ALCANCE letras) e devolve a nova posição
function mdPularEspacos(s, k) {
	const limite = Math.min(s.length, k + MD_ALCANCE);					// Até onde pode andar
	while (k < limite && /[ \t\n]/.test(s[k])) k++;						// Anda sobre espaços e quebras de linha
	return k;															// Nova posição
}

// Função que lê "[texto](endereço)" a partir do "[" em p; devolve o texto, o endereço e onde termina, ou null se não for um link
function mdLerColchetes(s, p) {
	let profundidade = 0;												// Quantos "[" ainda estão abertos
	let q = -1;															// Posição do "]" que fecha o primeiro "["
	const limite = Math.min(s.length, p + MD_ALCANCE);					// Até onde a busca pode andar
	for (let k = p; k < limite; k++) {									// Para cada letra
		if (s[k] === "\\") {											// Barra invertida protege a letra seguinte
			k++;														// Pula a letra protegida
		} else if (s[k] === "[") {										// Abre colchete
			profundidade++;												// Mais um aberto
		} else if (s[k] === "]") {										// Fecha colchete
			profundidade--;												// Um a menos
			if (profundidade === 0) {									// Fechou o primeiro
				q = k;													// Guarda a posição
				break;													// Achou
			}
		}
	}
	if (q < 0 || s[q + 1] !== "(") return null;							// Sem "](": não é link
	let k = mdPularEspacos(s, q + 2);									// Começo do endereço
	let endereco = "";													// Endereço do link
	if (s[k] === "<") {													// Endereço entre "<" e ">"
		const fim = s.indexOf(">", k + 1);								// Onde fecha
		if (fim < 0 || fim - k > MD_ALCANCE || s.slice(k, fim).includes("\n")) return null;	// Longe demais ou com quebra de linha: não é link
		endereco = s.slice(k + 1, fim);									// Endereço sem os sinais
		k = fim + 1;													// Depois do ">"
	} else {
		const inicio = k;												// Onde o endereço começa
		let abertos = 0;												// Parênteses abertos dentro do endereço
		while (k < s.length && k - inicio < MD_ALCANCE) {				// Anda pelo endereço
			if (/\s/.test(s[k])) break;									// Espaço termina o endereço
			if (s[k] === "\\" && k + 1 < s.length) {					// Barra invertida protege a letra seguinte
				k += 2;													// Pula as duas
				continue;												// Próxima letra
			}
			if (s[k] === "(") {
				abertos++;												// Parêntese que abre
			} else if (s[k] === ")") {
				if (abertos === 0) break;								// Este ")" fecha o link
				abertos--;												// Este ")" fecha um "(" do endereço
			}
			k++;														// Próxima letra
		}
		endereco = s.slice(inicio, k);									// Endereço lido
	}
	k = mdPularEspacos(s, k);											// Depois do endereço
	if (s[k] === '"' || s[k] === "'") {									// Título opcional entre aspas
		const fim = s.indexOf(s[k], k + 1);								// Onde o título fecha
		if (fim < 0 || fim - k > MD_ALCANCE) return null;				// Sem fim: não é link
		k = mdPularEspacos(s, fim + 1);									// Depois do título
	}
	if (s[k] !== ")") return null;										// O link precisa terminar em ")"
	return { texto: s.slice(p + 1, q), endereco: endereco, fim: k + 1 };	// Texto, endereço e posição onde termina
}

// Função que transforma os sinais de negrito e itálico que sobraram sem par em texto comum
function mdDelimitadorParaTexto(no) {
	return no.t === "delim" ? { t: "texto", v: no.c.repeat(no.n) } : no;	// Sinal sem par vira texto; o resto continua igual
}

// Função que casa os sinais "*", "_" e "~~" em pares e devolve a lista final de pedaços (texto, negrito, itálico, riscado...)
function mdResolverEnfase(nos) {
	if (nos.length > MD_MAXIMO_DE_PEDACOS) return nos.map(mdDelimitadorParaTexto);	// Parágrafo enorme: não formata, para não travar
	let i = 0;															// Pedaço que está sendo examinado
	while (i < nos.length) {											// Para cada pedaço
		const fechador = nos[i];										// Pedaço atual: pode estar fechando algo
		if (fechador.t !== "delim" || !fechador.fecha || fechador.n === 0) {	// Não fecha nada
			i++;														// Próximo pedaço
			continue;													// Segue
		}
		let achou = -1;													// Posição do sinal que abre
		for (let j = i - 1; j >= 0; j--) {								// Procura para trás o sinal que abre
			const candidato = nos[j];									// Pedaço candidato
			if (candidato.t !== "delim" || candidato.c !== fechador.c || !candidato.abre || candidato.n === 0) continue;	// Não serve
			if ((candidato.fecha || fechador.abre) && (candidato.orig + fechador.orig) % 3 === 0 && !(candidato.orig % 3 === 0 && fechador.orig % 3 === 0)) continue;	// Regra dos múltiplos de 3 (evita casar "*a**b*" do jeito errado)
			achou = j;													// Este abre
			break;														// Achou
		}
		if (achou < 0) {												// Ninguém abre este sinal
			i++;														// Próximo pedaço
			continue;													// Segue
		}
		const abridor = nos[achou];										// Sinal que abre
		const usar = fechador.c === "~" ? 2 : (abridor.n >= 2 && fechador.n >= 2 ? 2 : 1);	// Dois sinais: negrito (ou riscado); um: itálico
		const tipo = fechador.c === "~" ? "riscado" : (usar === 2 ? "negrito" : "italico");	// Tipo de destaque
		const dentro = nos.slice(achou + 1, i).map(mdDelimitadorParaTexto);	// O que está entre os dois sinais (sinais sem par viram texto)
		abridor.n -= usar;												// Gastou sinais do que abre
		fechador.n -= usar;												// Gastou sinais do que fecha
		nos.splice(achou + 1, i - achou - 1, { t: tipo, f: dentro });	// Troca tudo o que estava entre os sinais pelo pedaço com destaque
		i = achou + 2;													// Volta para o sinal que fecha (pode sobrar parte dele)
	}
	return nos.filter(function (no) { return !(no.t === "delim" && no.n === 0); }).map(mdDelimitadorParaTexto);	// Tira os sinais gastos e deixa os que sobraram como texto
}

// Função que lê o texto de um parágrafo (ou título, célula...) e devolve a lista de pedaços; "semLink" vale para dentro de um link (links não ficam dentro de links)
function mdLerInline(s, nivel, semLink) {
	const nos = [];														// Pedaços encontrados
	let letras = "";													// Texto comum ainda não guardado
	const guardarLetras = function () {									// Guarda o texto comum acumulado como um pedaço
		if (letras !== "") {											// Há texto acumulado
			nos.push({ t: "texto", v: letras });						// Guarda
			letras = "";												// Zera
		}
	};
	const semPar = {};													// Tamanhos de sequências de crases que já se sabe não terem par
	let proximoMaior = -2;												// Posição do próximo ">" (-2: ainda não procurou; -1: não há mais)
	let i = 0;															// Letra que está sendo lida
	while (i < s.length) {												// Para cada letra
		const c = s[i];													// Letra atual

		// Barra invertida: protege o sinal seguinte ("\*" é um asterisco de verdade)
		if (c === "\\" && i + 1 < s.length && MD_ESCAPAVEL.test(s[i + 1])) {	// Barra seguida de um sinal
			letras += s[i + 1];											// O sinal entra como texto
			i += 2;														// Pula os dois
			continue;													// Próxima letra
		}

		// Código no meio do texto: `assim`
		if (c === "`") {												// Crase
			let k = i;													// Fim da sequência de crases
			while (k < s.length && s[k] === "`") k++;					// Conta as crases seguidas
			const tamanho = k - i;										// Quantas crases
			let fim = -1;												// Onde está a sequência que fecha
			if (!semPar[tamanho]) {										// Ainda vale procurar
				let p = k;												// Onde a busca está
				while (p < s.length) {									// Procura uma sequência do mesmo tamanho
					const q = s.indexOf("`", p);						// Próxima crase
					if (q < 0) break;									// Não há mais
					let r = q;											// Fim da sequência achada
					while (r < s.length && s[r] === "`") r++;			// Conta as crases seguidas
					if (r - q === tamanho) {							// Mesmo tamanho: fecha o código
						fim = q;										// Guarda
						break;											// Achou
					}
					p = r;												// Segue a busca depois dela
				}
				if (fim < 0) semPar[tamanho] = true;					// Não achou: lembra, para não procurar de novo
			}
			if (fim >= 0) {												// Código com abertura e fechamento
				let codigo = s.slice(k, fim).replace(/\n/g, " ");		// Texto do código (quebra de linha vira espaço)
				if (codigo.length > 2 && codigo[0] === " " && codigo[codigo.length - 1] === " " && codigo.trim() !== "") codigo = codigo.slice(1, -1);	// Um espaço de cada ponta é só afastamento
				guardarLetras();										// Guarda o texto de antes
				nos.push({ t: "codigo", v: codigo });					// Guarda o código
				i = fim + tamanho;										// Segue depois do fechamento
			} else {
				letras += s.slice(i, k);								// Sem fechamento: as crases são texto
				i = k;													// Segue depois delas
			}
			continue;													// Próxima letra
		}

		// Link [texto](endereço) e imagem ![texto](endereço)
		if (c === "[" || (c === "!" && s[i + 1] === "[")) {				// Pode ser link ou imagem
			const imagem = c === "!";									// Imagem tem um "!" antes
			const achado = !semLink || imagem ? mdLerColchetes(s, imagem ? i + 1 : i) : null;	// Tenta ler os colchetes e o endereço
			if (achado) {												// É link ou imagem
				guardarLetras();										// Guarda o texto de antes
				const anexoId = mdIdDoAnexo(achado.endereco);			// Endereço "anexo:ID" aponta para um arquivo guardado neste aparelho (ou null)
				if (anexoId !== null) {									// Arquivo anexado: imagem ou cartão do arquivo (quem desenha é o anexos.js)
					const textoDoAnexo = achado.texto.replace(/\\(?=[!-\/:-@\[-`{-~])/g, "");	// Texto entre os colchetes, sem as barras de proteção
					nos.push(semLink ? { t: "texto", v: textoDoAnexo } : { t: "anexo", id: anexoId, texto: textoDoAnexo, imagem: imagem });	// Dentro de um link vira só texto
				} else if (imagem) {									// Imagens da internet nunca são carregadas (nada de rastreadores): vira link com a descrição
					const descricao = "Imagem: " + (achado.texto.replace(/\\(?=[!-\/:-@\[-`{-~])/g, "") || achado.endereco);	// Descrição da imagem
					nos.push(semLink ? { t: "texto", v: descricao } : { t: "link", endereco: achado.endereco, f: [{ t: "texto", v: descricao }] });	// Link (ou texto, se já está dentro de um link)
				} else {
					nos.push({ t: "link", endereco: achado.endereco, f: nivel < MD_NIVEL_MAXIMO ? mdLerInline(achado.texto, nivel + 1, true) : [{ t: "texto", v: achado.texto }] });	// Link com o texto também interpretado
				}
				i = achado.fim;											// Segue depois do link
				continue;												// Próxima letra
			}
		}

		// Endereço entre "<" e ">": <https://exemplo.com> ou <nome@exemplo.com>
		if (c === "<") {												// Abre "<"
			if (proximoMaior !== -1 && proximoMaior < i) proximoMaior = s.indexOf(">", i + 1);	// Procura o próximo ">" (só quando o guardado já ficou para trás)
			if (proximoMaior > i && proximoMaior - i < MD_ALCANCE) {	// Há um ">" por perto
				const dentro = s.slice(i + 1, proximoMaior);			// O que está entre os sinais
				let endereco = null;									// Endereço do link
				if (!/[\s<]/.test(dentro)) {							// Sem espaços dentro
					if (/^https?:\/\//i.test(dentro)) endereco = dentro;	// Endereço da internet
					else if (/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(dentro)) endereco = "mailto:" + dentro;	// E-mail
				}
				if (endereco !== null && !semLink) {					// Link válido
					guardarLetras();									// Guarda o texto de antes
					nos.push({ t: "link", endereco: endereco, f: [{ t: "texto", v: dentro }] });	// Guarda o link
					i = proximoMaior + 1;								// Segue depois do ">"
					continue;											// Próxima letra
				}
			}
		}

		// Endereço solto no texto: https://exemplo.com
		if (c === "h" && !semLink && (i === 0 || !/[\p{L}\p{N}]/u.test(s[i - 1])) && (s.startsWith("http://", i) || s.startsWith("https://", i))) {	// Começa com http:// ou https://
			let k = i;													// Fim do endereço
			while (k < s.length && !/[\s<]/.test(s[k])) k++;			// Vai até um espaço
			let fimDoEndereco = k - i;									// Tamanho do endereço
			let abre = 0;												// Quantos "(" há no endereço
			let fecha = 0;												// Quantos ")" há no endereço
			for (let p = i; p < k; p++) {								// Conta os parênteses
				if (s[p] === "(") abre++;								// Mais um "("
				else if (s[p] === ")") fecha++;							// Mais um ")"
			}
			while (fimDoEndereco > 0) {									// Tira o que não faz parte do endereço no fim
				const ultimo = s[i + fimDoEndereco - 1];				// Última letra
				if (".,;:!?'\"*_~]}>".includes(ultimo)) {				// Pontuação do fim da frase
					fimDoEndereco--;									// Tira
				} else if (ultimo === ")" && fecha > abre) {			// ")" que fecha um "(" de fora do endereço
					fecha--;											// Tira
					fimDoEndereco--;									// Tira
				} else {
					break;												// O resto é endereço
				}
			}
			if (fimDoEndereco > (s.startsWith("https://", i) ? 8 : 7)) {	// Tem algo depois do "https://"
				const endereco = s.slice(i, i + fimDoEndereco);			// Endereço limpo
				guardarLetras();										// Guarda o texto de antes
				nos.push({ t: "link", endereco: endereco, f: [{ t: "texto", v: endereco }] });	// Guarda o link
				i += fimDoEndereco;										// Segue depois do endereço
				continue;												// Próxima letra
			}
		}

		// Sinais de destaque: *itálico*, **negrito**, _itálico_, ~~riscado~~
		if (c === "*" || c === "_" || c === "~") {						// Sinal de destaque
			let k = i;													// Fim da sequência do mesmo sinal
			while (k < s.length && s[k] === c) k++;						// Conta os sinais seguidos
			const quantos = k - i;										// Quantos sinais
			if (c === "~" && quantos !== 2) {							// "~" só vale em dupla
				letras += s.slice(i, k);								// Vira texto
				i = k;													// Segue
				continue;												// Próxima letra
			}
			const antes = i > 0 ? s[i - 1] : " ";						// Letra antes da sequência
			const depois = k < s.length ? s[k] : " ";					// Letra depois da sequência
			const espacoAntes = /\s/.test(antes);						// Antes é espaço?
			const espacoDepois = /\s/.test(depois);						// Depois é espaço?
			const sinalAntes = MD_PONTUACAO.test(antes);				// Antes é pontuação?
			const sinalDepois = MD_PONTUACAO.test(depois);				// Depois é pontuação?
			const colaNoDepois = !espacoDepois && (!sinalDepois || espacoAntes || sinalAntes);	// O sinal "gruda" na palavra de depois (pode abrir)
			const colaNoAntes = !espacoAntes && (!sinalAntes || espacoDepois || sinalDepois);	// O sinal "gruda" na palavra de antes (pode fechar)
			let abre = colaNoDepois;									// Pode abrir um destaque?
			let fecha = colaNoAntes;									// Pode fechar um destaque?
			if (c === "_") {											// O "_" no meio de uma palavra (nome_de_variavel) não destaca nada
				abre = colaNoDepois && (!colaNoAntes || sinalAntes);	// Só abre no começo de palavra
				fecha = colaNoAntes && (!colaNoDepois || sinalDepois);	// Só fecha no fim de palavra
			}
			guardarLetras();											// Guarda o texto de antes
			nos.push({ t: "delim", c: c, n: quantos, orig: quantos, abre: abre, fecha: fecha });	// Guarda o sinal para casar depois
			i = k;														// Segue depois da sequência
			continue;													// Próxima letra
		}

		letras += c;													// Letra comum
		i++;															// Próxima letra
	}
	guardarLetras();													// Guarda o texto que sobrou
	return mdResolverEnfase(nos);										// Casa os sinais de destaque e devolve tudo
}

/* ---------- Montagem dos elementos da página ---------- */
// Função que devolve o id de um arquivo anexado quando o endereço é "anexo:ID"; devolve null para qualquer outro endereço
function mdIdDoAnexo(endereco) {
	const achado = /^anexo:([A-Za-z0-9_-]{1,200})$/.exec(endereco.trim());	// "anexo:" seguido do id (só letras, números, "-" e "_")
	return achado ? achado[1] : null;									// O id (ou null)
}

// Função que devolve o endereço pronto para virar link, ou null se ele não for seguro
function mdEnderecoSeguro(endereco) {
	let limpo = endereco.replace(/\\([!-\/:-@\[-`{-~])/g, "$1").replace(/[\u0000-\u001f\u007f-\u009f]/g, "").replace(/ /g, "%20");	// Tira as barras de proteção e as letras de controle (truques como "java\nscript:") e troca espaço por "%20"
	if (/^www\./i.test(limpo)) limpo = "https://" + limpo;				// "www.site.com" vira "https://www.site.com"
	return MD_ENDERECO_SEGURO.test(limpo) ? limpo : null;				// Só http, https, mailto e tel
}

// Função que junta só as letras de uma lista de pedaços (sem formatação); serve de nome para as caixas de tarefa
function mdTextoPuro(nos) {
	return nos.map(function (no) {										// Para cada pedaço
		if (no.t === "texto" || no.t === "codigo") return no.v;			// Texto e código: as letras
		if (no.t === "anexo") return no.texto;							// Arquivo anexado: o texto entre os colchetes
		return no.f ? mdTextoPuro(no.f) : "";							// Destaques e links: as letras de dentro
	}).join("");														// Tudo junto
}

// Função que coloca os pedaços de texto dentro do elemento "pai"
function mdMontarInline(nos, pai) {
	nos.forEach(function (no) {											// Para cada pedaço
		if (no.t === "texto") {											// Texto comum
			if (no.v !== "") pai.appendChild(document.createTextNode(no.v));	// Entra como texto puro (nunca como HTML)
			return;														// Próximo pedaço
		}
		if (no.t === "link") {											// Link
			const endereco = mdEnderecoSeguro(no.endereco);				// Endereço seguro (ou null)
			if (endereco === null) {									// Endereço que não pode virar link
				mdMontarInline(no.f, pai);								// Mostra só o texto
				return;													// Próximo pedaço
			}
			const link = document.createElement("a");					// Elemento do link
			link.href = endereco;										// Destino
			link.target = "_blank";										// Abre em outra aba (a anotação continua aberta)
			link.rel = "noopener noreferrer";							// A página aberta não ganha acesso a esta
			mdMontarInline(no.f, link);									// Texto do link
			pai.appendChild(link);										// Coloca o link
			return;														// Próximo pedaço
		}
		if (no.t === "anexo") {											// Arquivo anexado: fica uma marca com o id, que o anexos.js troca pela imagem ou pelo cartão do arquivo (sem o anexos.js, aparece só o texto)
			const marca = document.createElement("span");				// Marca
			marca.className = "anexo-marca";							// Classe que o anexos.js procura
			marca.dataset.anexo = no.id;								// Id do arquivo
			marca.dataset.imagem = no.imagem ? "1" : "0";				// Escrito como imagem ("![...]") ou como link ("[...]")
			marca.textContent = no.texto;								// Texto entre os colchetes (textContent: texto seguro)
			pai.appendChild(marca);										// Coloca a marca
			return;														// Próximo pedaço
		}
		const etiquetas = { codigo: "code", negrito: "strong", italico: "em", riscado: "del" };	// Elemento de cada tipo de destaque
		const elemento = document.createElement(etiquetas[no.t]);		// Elemento do destaque
		if (no.t === "codigo") elemento.textContent = no.v;				// Código: o texto
		else mdMontarInline(no.f, elemento);							// Outros: o que está dentro
		pai.appendChild(elemento);										// Coloca o elemento
	});
}

// Função que cria os elementos dos blocos dentro do elemento "pai"
function mdMontarBlocos(blocos, pai) {
	blocos.forEach(function (bloco) {									// Para cada bloco
		let elemento = null;											// Elemento do bloco
		if (bloco.tipo === "titulo") {									// Título
			elemento = document.createElement("h" + Math.min(6, bloco.nivel + 1));	// "#" vira h2, "##" vira h3... (o h1 é o nome da anotação)
			mdMontarInline(mdLerInline(bloco.texto, 0, false), elemento);	// Texto do título
		} else if (bloco.tipo === "paragrafo") {						// Parágrafo
			elemento = document.createElement("p");						// Elemento do parágrafo
			mdMontarInline(mdLerInline(bloco.texto, 0, false), elemento);	// Texto do parágrafo
		} else if (bloco.tipo === "codigo") {							// Bloco de código
			elemento = document.createElement("pre");					// Elemento do bloco
			const codigo = document.createElement("code");				// Elemento do código
			codigo.textContent = bloco.texto;							// O código entra como texto puro
			elemento.appendChild(codigo);								// Coloca o código no bloco
		} else if (bloco.tipo === "citacao") {							// Citação
			elemento = document.createElement("blockquote");			// Elemento da citação
			mdMontarBlocos(bloco.filhos, elemento);						// O que está dentro da citação
		} else if (bloco.tipo === "regua") {							// Linha horizontal
			elemento = document.createElement("hr");					// Elemento da linha
		} else if (bloco.tipo === "lista") {							// Lista
			elemento = document.createElement(bloco.ordenada ? "ol" : "ul");	// Numerada ou com marcadores
			if (bloco.ordenada && bloco.inicio !== 1) elemento.start = bloco.inicio;	// Numeração que não começa em 1
			bloco.itens.forEach(function (item) {						// Para cada item
				const li = document.createElement("li");				// Elemento do item
				li.dataset.linha = String(item.n);						// Linha do texto onde o item está (a tarefa usa para se marcar no texto)
				const filhos = item.filhos.slice();						// Cópia dos blocos de dentro do item
				let destino = li;										// Onde vai o texto do item
				let nos = [];											// Pedaços do texto do item
				if (filhos.length > 0 && filhos[0].tipo === "paragrafo") nos = mdLerInline(filhos.shift().texto, 0, false);	// O primeiro parágrafo vira o texto do item (sem o <p>)
				if (item.tarefa !== null) {								// Item é uma tarefa
					li.className = item.tarefa ? "tarefa feita" : "tarefa";	// Classes para o CSS
					const caixa = document.createElement("input");		// Caixinha de marcar
					caixa.type = "checkbox";							// Tipo da caixinha
					caixa.checked = item.tarefa;						// Marcada se a tarefa está feita
					caixa.setAttribute("aria-label", mdTextoPuro(nos).slice(0, 100) || "Tarefa");	// Nome da caixinha para os leitores de tela
					const alvo = document.createElement("label");		// Área de toque em volta da caixinha (tocar nela é tocar na caixinha; o CSS dá o tamanho)
					alvo.className = "tarefa-alvo";						// Classe para o CSS
					alvo.appendChild(caixa);							// Coloca a caixinha na área de toque
					li.appendChild(alvo);								// Coloca a área no item
					destino = document.createElement("span");			// Texto da tarefa (o CSS risca só ele)
					destino.className = "tarefa-texto";					// Classe do texto da tarefa
					li.appendChild(destino);							// Coloca o texto da tarefa
				}
				mdMontarInline(nos, destino);							// Texto do item
				mdMontarBlocos(filhos, li);								// O resto do item (outros parágrafos, listas dentro de listas)
				elemento.appendChild(li);								// Coloca o item na lista
			});
		} else if (bloco.tipo === "tabela") {							// Tabela
			elemento = document.createElement("div");					// Caixa que rola de lado quando a tabela é larga
			elemento.className = "tabela-md";							// Classe para o CSS
			const tabela = document.createElement("table");				// Elemento da tabela
			const cabeca = document.createElement("thead");				// Cabeçalho
			const linhaDoCabecalho = document.createElement("tr");		// Linha do cabeçalho
			bloco.cabecalho.forEach(function (texto, coluna) {			// Para cada coluna
				const celula = document.createElement("th");			// Célula do cabeçalho
				celula.style.textAlign = bloco.alinhamentos[coluna];	// Alinhamento da coluna
				mdMontarInline(mdLerInline(texto, 0, false), celula);	// Texto da célula
				linhaDoCabecalho.appendChild(celula);					// Coloca a célula
			});
			cabeca.appendChild(linhaDoCabecalho);						// Coloca a linha no cabeçalho
			tabela.appendChild(cabeca);									// Coloca o cabeçalho na tabela
			const corpo = document.createElement("tbody");				// Corpo da tabela
			bloco.corpo.forEach(function (celulas) {					// Para cada linha
				const linha = document.createElement("tr");				// Linha
				celulas.forEach(function (texto, coluna) {				// Para cada célula
					const celula = document.createElement("td");		// Célula
					celula.style.textAlign = bloco.alinhamentos[coluna];	// Alinhamento da coluna
					mdMontarInline(mdLerInline(texto, 0, false), celula);	// Texto da célula
					linha.appendChild(celula);							// Coloca a célula
				});
				corpo.appendChild(linha);								// Coloca a linha no corpo
			});
			tabela.appendChild(corpo);									// Coloca o corpo na tabela
			elemento.appendChild(tabela);								// Coloca a tabela na caixa
		}
		if (elemento === null) return;									// Bloco desconhecido: ignora
		elemento.dataset.linha = String(bloco.n);						// Linha do texto onde o bloco começa (clicar no bloco leva o cursor até ela)
		pai.appendChild(elemento);										// Coloca o bloco
	});
}

// Função principal: recebe o texto da anotação e devolve os elementos prontos (um DocumentFragment) para colocar na página
function montarMarkdown(texto) {
	const fragmento = document.createDocumentFragment();				// Onde os elementos são colocados
	const limpo = String(texto).replace(/\r\n?/g, "\n");				// Quebras de linha do Windows e do Mac antigo viram "\n"
	if (limpo.length > MD_TAMANHO_MAXIMO) {								// Texto grande demais
		const aviso = document.createElement("p");						// Aviso
		aviso.className = "aviso-md";									// Classe para o CSS
		aviso.textContent = "Anotação grande demais para formatar (mais de " + MD_TAMANHO_MAXIMO + " letras): mostrando como texto simples.";	// Texto do aviso
		const simples = document.createElement("p");					// O texto, sem formatação
		simples.textContent = limpo;									// Entra como texto puro
		fragmento.append(aviso, simples);								// Coloca os dois
		return fragmento;												// Pronto
	}
	const linhas = limpo.split("\n").map(function (t, n) { return { t: mdExpandirTabs(t), n: n }; });	// Linhas do texto, cada uma com o seu número
	mdMontarBlocos(mdLerBlocos(linhas, 0), fragmento);					// Lê os blocos e cria os elementos
	return fragmento;													// Pronto
}