/* Página da anotação: mostra e edita o nome e o texto de um planeta (a anotação principal) ou de uma nota dele, com salvamento automático (usa dados.js); o texto é escrito em Markdown e pode ser lido formatado (usa markdown.js); a barra lateral com as pastas e notas é do arvore.js */

/* ---------- Elementos e constantes ---------- */
const caminhoDaPagina = document.querySelector("#caminho");			// <nav> onde fica o caminho "Universo > Galáxia > Sistema > Anotação"
const cartaoAnotacao = document.querySelector("#anotacao");			// Cartão de vidro com a anotação
const cartaoNaoEncontrada = document.querySelector("#nao-encontrada");	// Cartão de aviso para anotação que não existe
const campoNome = document.querySelector("#nome");					// <textarea> com o nome da anotação (editável)
const campoDatas = document.querySelector("#datas");				// <p> com as datas de criação e de edição
const campoEstado = document.querySelector("#estado");				// <p> com o aviso de salvamento ("Salvo", "Salvando…"...)
const campoTexto = document.querySelector("#texto");				// <textarea> com o texto da anotação (editável)
const botaoVoltar = document.querySelector("#voltar");				// Link que volta ao sistema
const botaoApagar = document.querySelector("#apagar");				// Botão que abre a janelinha de confirmação para apagar
const dialogoApagar = document.querySelector("#confirmar-apagar");	// Janelinha de confirmação (<dialog>)
const dialogoNome = document.querySelector("#dialogo-nome");		// Lugar do nome da anotação dentro da janelinha
const botaoCancelarApagar = document.querySelector("#cancelar-apagar");	// Botão "Cancelar" da janelinha
const botaoConfirmarApagar = document.querySelector("#confirmar-apagar-botao");	// Botão "Apagar" da janelinha
const botaoLer = document.querySelector("#modo-ler");					// Botão que mostra a anotação formatada
const botaoEditar = document.querySelector("#modo-editar");				// Botão que mostra o campo de texto
const campoLeitura = document.querySelector("#leitura");				// <div> com a anotação formatada (Markdown)
const tituloDoApagar = document.querySelector("#dialogo-titulo");		// Pergunta da janelinha de apagar
const restoDoApagar = document.querySelector("#dialogo-resto");			// Resto da frase da janelinha (o nome vem antes dele)
const botaoAnexar = document.querySelector("#anexar");					// Botão "Anexar" (imagens e PDFs; a referência vai para o texto)
const TITULO_DO_SITE = "Universo de Anotações";						// Final do título da aba do navegador
const PAGINA_DO_UNIVERSO = "index.html";							// Endereço do Universo (a página principal)
const ATRASO_SALVAR = 600;											// Milissegundos de pausa na digitação antes de salvar sozinho
const AVISO_NOME_VAZIO = "Nome vazio: continua valendo o nome anterior";	// Aviso quando o nome é apagado e o campo fica vazio

/* ---------- Estado ---------- */
let destinoVoltar = PAGINA_DO_UNIVERSO;								// Para onde o botão "voltar" e a tecla Esc levam (o sistema da anotação, quando ele existe)
let anotacaoId = null;													// Id do que está aberto no cartão: o planeta ou uma nota dele (null quando não há nada para mostrar)
let nomeSalvo = "";													// Nome que está salvo no localStorage agora
let textoSalvo = "";												// Texto que está salvo no localStorage agora
let temporizadorSalvar = null;										// Temporizador do salvamento automático (null quando não há nenhum esperando)
let modoAtual = "editar";												// Modo da página: "ler" (anotação formatada) ou "editar" (campo de texto)
let planetaAbertoId = null;												// Id do planeta cuja página está aberta (a anotação principal; null se ele não existe)
let tipoAtual = "planeta";												// O que está aberto no cartão: "planeta" (a anotação principal) ou "nota" (uma nota dentro do planeta)
let alvoDoApagar = null;												// O que a janelinha vai apagar se o usuário confirmar: { tipo, id } (null quando ela está fechada)

/* ---------- Consultas ---------- */
// Função que acha a anotação com o id recebido e o lugar onde ela mora; devolve null se a anotação não existir
function buscarAnotacao(id) {
	const dados = carregar();											// Tudo o que está salvo (função do dados.js)
	const planeta = dados.planetas.find(function (p) { return p.id === id; });	// A anotação (o "planeta")
	if (!planeta) return null;											// Não existe: nada a mostrar
	const sistema = dados.sistemas.find(function (s) { return s.id === planeta.sistemaId; }) || null;	// O sistema da anotação (ou null se ele sumiu)
	const galaxia = sistema ? (dados.galaxias.find(function (g) { return g.id === sistema.galaxiaId; }) || null) : null;	// A galáxia do sistema (ou null)
	return { planeta: planeta, sistema: sistema, galaxia: galaxia };	// Devolve a anotação e o lugar dela
}

// Função que acha uma nota do planeta aberto; devolve null se ela não existir ou for de outro planeta
function buscarNota(id) {
	const nota = carregar().notas.find(function (n) { return n.id === id; });	// A nota (função do dados.js)
	return nota && nota.planetaId === planetaAbertoId ? nota : null;	// Só vale se for deste planeta
}

// Função que devolve como o item aberto (o planeta ou a nota) está salvo agora; null se ele não existir mais
function buscarItemAberto() {
	if (anotacaoId === null) return null;								// Nada aberto
	if (tipoAtual === "nota") return buscarNota(anotacaoId);			// Uma nota está aberta: procura ela
	const info = buscarAnotacao(anotacaoId);							// O planeta está aberto: procura ele
	return info ? info.planeta : null;									// O planeta (ou null)
}

// Função que escreve o que há dentro de um planeta ou de uma pasta ("3 notas, 2 pastas e 1 arquivo"); devolve texto vazio se não há nada
function descreverConteudo(conteudo) {
	const partes = [];													// Pedaços da frase
	if (conteudo.notas > 0) partes.push(conteudo.notas + (conteudo.notas === 1 ? " nota" : " notas"));	// Quantas notas
	if (conteudo.pastas > 0) partes.push(conteudo.pastas + (conteudo.pastas === 1 ? " pasta" : " pastas"));	// Quantas pastas
	if (conteudo.arquivos > 0) partes.push(conteudo.arquivos + (conteudo.arquivos === 1 ? " arquivo" : " arquivos"));	// Quantos arquivos
	if (partes.length <= 1) return partes.join("");						// Nenhum ou um pedaço: não precisa de "e"
	return partes.slice(0, -1).join(", ") + " e " + partes[partes.length - 1];	// "a, b e c"
}

// Função que monta o endereço do Universo, da galáxia ou do sistema (o mesmo formato que o navegacao.js lê)
function enderecoDoMapa(galaxiaId, sistemaId) {
	if (!galaxiaId) return PAGINA_DO_UNIVERSO;							// Sem galáxia: o Universo
	let endereco = PAGINA_DO_UNIVERSO + "?galaxia=" + encodeURIComponent(galaxiaId);	// Galáxia
	if (sistemaId) endereco += "&sistema=" + encodeURIComponent(sistemaId);	// Sistema (só faz sentido junto com a galáxia)
	return endereco;													// Endereço pronto
}

// Função que escreve uma data ISO por extenso ("13 de dezembro de 2026 às 01:46"); devolve null se a data não existir ou for inválida
function formatarData(iso) {
	if (!iso) return null;												// Sem data
	const data = new Date(iso);											// Converte o texto numa data
	if (Number.isNaN(data.getTime())) return null;						// Data inválida
	return data.toLocaleString("pt-BR", { dateStyle: "long", timeStyle: "short" });	// Texto em português do Brasil
}

/* ---------- Desenho ---------- */
// Função que monta o caminho no topo: cada parte, menos a última, é um link; "nota" (opcional) é a nota aberta dentro do planeta e passa a ser a última parte
function montarCaminho(info, nota) {
	const itens = [{ texto: "Universo", href: PAGINA_DO_UNIVERSO }];	// Primeira parte: o Universo
	// Se a galáxia existe, entra no caminho
	if (info && info.galaxia) {
		itens.push({ texto: info.galaxia.nome, href: enderecoDoMapa(info.galaxia.id, null) });	// Galáxia
	}
	// Se o sistema existe (e a galáxia também), entra no caminho
	if (info && info.sistema && info.galaxia) {
		itens.push({ texto: info.sistema.nome, href: enderecoDoMapa(info.galaxia.id, info.sistema.id) });	// Sistema
	}
	// O planeta (a anotação principal): é a última parte quando ele mesmo está aberto e vira um link quando uma nota dele está aberta
	if (info) {
		itens.push({ texto: info.planeta.nome, href: nota ? "anotacao.html?planeta=" + encodeURIComponent(info.planeta.id) : null, planeta: true });	// Anotação principal
	} else {
		itens.push({ texto: "Anotação não encontrada", href: null });	// Aviso de que não existe
	}
	// A nota aberta é a última parte (sem link)
	if (info && nota) {
		itens.push({ texto: nota.nome, href: null });					// Nota
	}

	const lista = document.createElement("ol");							// Lista ordenada do caminho
	itens.forEach(function (item) {										// Para cada parte do caminho
		const li = document.createElement("li");						// Item da lista
		// Partes com destino viram links; a última é só texto
		if (item.href) {
			const link = document.createElement("a");					// Link para a parte
			link.href = item.href;										// Destino
			if (item.planeta) link.dataset.planeta = "1";				// Marca o link da anotação principal: o clique abre ela na própria página, sem recarregar
			link.textContent = item.texto;								// Nome (textContent: texto seguro)
			li.appendChild(link);										// Coloca o link no item
		} else {
			const atual = document.createElement("span");				// Texto da parte atual
			atual.setAttribute("aria-current", "page");					// Avisa os leitores de tela que é a página atual
			atual.textContent = item.texto;								// Nome (textContent: texto seguro)
			li.appendChild(atual);										// Coloca o texto no item
		}
		li.title = item.texto;											// Dica com o nome inteiro (os nomes longos são cortados com "…" pelo CSS)
		lista.appendChild(li);											// Coloca o item na lista
	});
	caminhoDaPagina.replaceChildren(lista);								// Troca o conteúdo do caminho pela lista nova
}

// Clique no link da anotação principal (no caminho): abre ela aqui mesmo, sem recarregar a página (com Ctrl, Shift ou o botão do meio, o navegador abre o link do jeito dele)
caminhoDaPagina.addEventListener("click", function (evento) {			// Evento de clique no caminho
	const link = evento.target.closest("a[data-planeta]");				// O link da anotação principal (ou null)
	if (!link || evento.button !== 0 || evento.ctrlKey || evento.shiftKey || evento.altKey || evento.metaKey) return;	// Outro link ou clique especial: o navegador cuida
	evento.preventDefault();											// Impede o navegador de abrir o link por conta própria
	abrirItem("planeta", planetaAbertoId);								// Abre a anotação principal
});

// Função que escreve as datas: sempre a de criação e, se a anotação já foi editada, também a de edição
function escreverDatas(planeta) {
	const criada = formatarData(planeta.criadoEm);						// Data de criação (ou null)
	const editada = formatarData(planeta.atualizadoEm);					// Data da última edição (ou null)
	const partes = [];													// Pedaços do texto das datas
	if (criada) partes.push("Criada em " + criada);						// Criação
	if (editada && planeta.atualizadoEm !== planeta.criadoEm) partes.push("Editada em " + editada);	// Edição (só se for diferente da criação)
	campoDatas.textContent = partes.join(" · ");						// Junta os pedaços com um ponto no meio
	campoDatas.hidden = partes.length === 0;							// Sem datas válidas: esconde a linha
}

// Função que escreve o aviso de salvamento; "aviso" true deixa o aviso destacado (algo deu errado)
function mostrarEstado(texto, aviso) {
	campoEstado.textContent = texto;									// Texto do aviso
	campoEstado.classList.toggle("aviso", Boolean(aviso));				// O CSS destaca os avisos de problema
}

// Função que faz um campo de texto crescer até caber todo o conteúdo (assim a página rola em vez do campo)
function ajustarAltura(campo) {
	if (campo.hidden) return;											// Campo escondido não tem altura para medir (ele é ajustado quando voltar a aparecer)
	const rolagem = document.scrollingElement.scrollTop;				// Guarda onde a página estava rolada (encolher o campo por um instante faria a página pular)
	campo.style.height = "auto";										// Deixa o campo voltar ao tamanho natural para medir o conteúdo
	campo.style.height = campo.scrollHeight + "px";						// Altura do conteúdo inteiro
	document.scrollingElement.scrollTop = rolagem;						// Devolve a rolagem de antes
}

// Função que troca o nome nos lugares da página que o mostram (título da aba e última parte do caminho)
function mostrarNomeNaPagina(nome) {
	document.title = nome + " — " + TITULO_DO_SITE;						// Título da aba
	campoNome.closest("h1").setAttribute("aria-label", nome);			// O <h1> só tem o campo dentro dele; o nome vai aqui para os leitores de tela lerem o título da página
	const atual = caminhoDaPagina.querySelector("[aria-current]");		// Última parte do caminho (a própria anotação)
	if (atual) {														// Se ela existir
		atual.textContent = nome;										// Novo nome (textContent: texto seguro)
		atual.parentElement.title = nome;								// Dica com o nome inteiro
	}
}

// Função que troca os textos do cartão conforme o que está aberto: a anotação principal ou uma nota
function ajustarTextosDoCartao(tipo) {
	const nota = tipo === "nota";										// É uma nota?
	campoNome.placeholder = nota ? "Nome da nota" : "Nome da anotação";	// Dica do campo do nome
	campoNome.setAttribute("aria-label", nota ? "Nome da nota" : "Nome da anotação");	// Nome do campo para os leitores de tela
	campoTexto.placeholder = nota ? "Escreva sua nota aqui…" : "Escreva sua anotação aqui…";	// Dica do campo do texto
	campoTexto.setAttribute("aria-label", nota ? "Texto da nota" : "Texto da anotação");	// Nome do campo para os leitores de tela
	botaoApagar.textContent = nota ? "Apagar nota" : "Apagar anotação";	// Texto do botão de apagar
}

// Função que põe na barra de endereço o planeta e a nota abertos (sem criar uma entrada no histórico): assim recarregar a página, ou copiar o endereço, mantém a nota aberta
function atualizarEndereco(tipo, id) {
	const endereco = location.pathname + "?planeta=" + encodeURIComponent(planetaAbertoId) + (tipo === "nota" ? "&nota=" + encodeURIComponent(id) : "");	// Endereço da página, com a nota se houver
	if (location.pathname + location.search === endereco) return;		// Já é este: nada a fazer
	// Alguns contextos não deixam mexer no endereço
	try {
		history.replaceState(history.state, "", endereco);				// Troca o endereço sem recarregar
	} catch (erro) {
		// Nada a fazer: a página funciona do mesmo jeito, só não guarda a nota no endereço
	}
}

// Função que abre no cartão o planeta (a anotação principal) ou uma nota dele; "opcoes" (opcional): novo true leva o cursor ao nome, já selecionado (nota recém-criada), renomear true faz o mesmo (pedido de renomear), inicial true é a abertura da página
function abrirItem(tipo, id, opcoes) {
	const config = opcoes || {};										// Opções (vazias se não vieram)
	if (anotacaoId !== null) salvarAgora();								// Salva o que estiver pendente do item que estava aberto
	const info = planetaAbertoId ? buscarAnotacao(planetaAbertoId) : null;	// O planeta e o lugar dele
	// O planeta sumiu (apagado em outra aba): recarrega para mostrar o aviso de "não encontrada"
	if (!info) {
		anotacaoId = null;												// Desliga o salvamento (não há mais o que salvar)
		location.reload();												// Recarrega a página
		return;															// Nada mais a fazer
	}
	const nota = tipo === "nota" ? buscarNota(id) : null;				// A nota pedida (ou null)
	const item = nota || info.planeta;									// O que vai para o cartão (se a nota não existir mais, abre a anotação principal)
	tipoAtual = nota ? "nota" : "planeta";								// O que está aberto agora
	anotacaoId = item.id;												// Guarda qual item está aberto
	nomeSalvo = item.nome;												// Nome que está salvo
	textoSalvo = item.texto || "";										// Texto que está salvo (vazio se não houver)
	campoNome.value = nomeSalvo;										// Nome no campo
	campoTexto.value = textoSalvo;										// Texto no campo
	escreverDatas(item);												// Datas
	mostrarEstado("");													// Sem aviso do item anterior
	ajustarTextosDoCartao(tipoAtual);									// Dicas e botão de apagar conforme o item
	definirModo(textoSalvo.trim() === "" ? "editar" : "ler", false);	// Item com texto abre para ler (formatado); item vazio abre para escrever
	cartaoAnotacao.hidden = false;										// Cartão visível (só visível dá para medir a altura dos campos)
	ajustarAltura(campoNome);											// Campo do nome do tamanho do nome
	ajustarAltura(campoTexto);											// Campo do texto do tamanho do texto
	montarCaminho(info, nota);											// Caminho no topo (com a nota, se for o caso)
	mostrarNomeNaPagina(item.nome);										// Título da aba, nome do título da página para os leitores de tela e última parte do caminho
	atualizarEndereco(tipoAtual, item.id);								// Endereço com a nota aberta
	selecionarNaArvore(tipoAtual, item.id, config.inicial === true);	// A barra lateral marca o item aberto (função do arvore.js)
	if (!config.inicial) window.scrollTo(0, 0);							// Outro item aberto: começa do alto da página
	// Nota recém-criada (ou pedido de renomear): o cursor vai para o nome, já selecionado, para o usuário só digitar por cima
	if (config.novo || config.renomear) {
		campoNome.focus({ preventScroll: true });						// Foco no nome
		campoNome.select();												// Seleciona o nome inteiro
	}
}

// Função que monta a página a partir da URL: ?planeta= diz o planeta e ?nota= (opcional) diz a nota aberta dentro dele
function mostrarAnotacao() {
	const parametros = new URLSearchParams(location.search);			// Parâmetros do endereço
	const id = parametros.get("planeta");								// Id do planeta, vindo de ?planeta=
	const info = id ? buscarAnotacao(id) : null;						// O planeta e o lugar dele (ou null)

	// Planeta que não existe: mostra o aviso
	if (!info) {
		montarCaminho(null, null);										// Caminho no topo
		cartaoNaoEncontrada.hidden = false;								// Aviso visível
		document.title = "Anotação não encontrada — " + TITULO_DO_SITE;	// Título da aba
		destinoVoltar = PAGINA_DO_UNIVERSO;								// Esc leva ao Universo
		return;															// Nada mais a fazer
	}

	// Planeta encontrado: guarda qual é e acerta o botão de voltar
	planetaAbertoId = info.planeta.id;									// Guarda qual planeta está aberto
	destinoVoltar = info.sistema && info.galaxia ? enderecoDoMapa(info.galaxia.id, info.sistema.id) : (info.galaxia ? enderecoDoMapa(info.galaxia.id, null) : PAGINA_DO_UNIVERSO);	// Volta ao sistema (ou à galáxia / ao Universo, se o sistema sumiu)
	botaoVoltar.setAttribute("href", destinoVoltar);					// Destino real do link (vale também em nova aba)
	botaoVoltar.textContent = info.sistema && info.galaxia ? "← Voltar ao sistema" : "← Voltar";	// Texto do botão

	// Liga a barra lateral e os anexos, e abre a nota pedida na URL (ou, sem ela, a anotação principal)
	iniciarArvore(planetaAbertoId, { abrir: abrirItem, apagar: pedirApagar, avisar: function (texto) { mostrarEstado(texto, true); }, inserirAnexo: inserirAnexoNoTexto });	// Monta a barra lateral (função do arvore.js), que chama estas funções
	iniciarAnexos(planetaAbertoId, { campoTexto: campoTexto, leitura: campoLeitura, cartao: cartaoAnotacao, pedidoParaOTexto: pedidoParaOTexto, aoAnexar: aoAnexarArquivos, avisar: mostrarEstado });	// Liga os anexos (função do anexos.js), que chamam estas funções
	const idDaNota = parametros.get("nota");							// Id da nota, vindo de ?nota= (ou null)
	const nota = idDaNota ? buscarNota(idDaNota) : null;				// A nota (ou null se não houver ou não existir mais)
	abrirItem(nota ? "nota" : "planeta", nota ? nota.id : info.planeta.id, { inicial: true });	// Abre a nota ou a anotação principal
}

/* ---------- Salvamento ---------- */
// Função que salva agora o que está nos campos (se algo mudou); é chamada pelo temporizador, ao sair de um campo e ao sair da página
function salvarAgora() {
	clearTimeout(temporizadorSalvar);									// Cancela o temporizador que estiver esperando (vamos salvar agora mesmo)
	temporizadorSalvar = null;											// Anota que não há mais temporizador
	if (anotacaoId === null) return;									// Nenhuma anotação aberta: nada a salvar

	const nomeDigitado = campoNome.value.trim();						// Nome do campo, sem espaços nas pontas
	const nomeVazio = nomeDigitado === "";								// O nome foi apagado?
	const nomeFinal = nomeVazio ? nomeSalvo : nomeDigitado;				// Nome vazio não vale: fica o nome que já estava salvo
	const texto = campoTexto.value;										// Texto do campo

	// Nada mudou em relação ao que está salvo: só acerta o aviso
	if (nomeFinal === nomeSalvo && texto === textoSalvo) {
		if (nomeVazio) mostrarEstado(AVISO_NOME_VAZIO, true);			// Nome apagado: avisa que o nome anterior continua valendo
		else if (campoEstado.textContent === "Salvando…") mostrarEstado("Salvo");	// Digitou e desfez: não há mais nada pendente
		return;															// Nada a salvar
	}

	let atualizada = null;												// Anotação devolvida pelo dados.js depois de salvar
	// O localStorage pode recusar o salvamento (por exemplo, se estiver cheio)
	try {
		atualizada = tipoAtual === "nota" ? atualizarNota(anotacaoId, nomeFinal, texto) : atualizarPlaneta(anotacaoId, nomeFinal, texto);	// Salva o nome e o texto da nota ou da anotação (funções do dados.js)
	} catch (erro) {
		mostrarEstado("Não foi possível salvar (armazenamento cheio?)", true);	// Avisa o problema; o que foi digitado continua na tela
		return;															// Tenta de novo na próxima alteração
	}
	// O item não existe mais (foi apagado em outra aba)
	if (!atualizada) {
		mostrarEstado(tipoAtual === "nota" ? "Esta nota foi apagada em outra aba; as alterações não foram salvas" : "Esta anotação foi apagada em outra aba; as alterações não foram salvas", true);	// Avisa o problema
		return;															// Nada foi salvo
	}

	const nomeMudou = atualizada.nome !== nomeSalvo;					// O nome salvo mudou?
	nomeSalvo = atualizada.nome;										// Agora este é o nome salvo
	textoSalvo = atualizada.texto;										// Agora este é o texto salvo
	escreverDatas(atualizada);											// A data de edição mudou
	mostrarNomeNaPagina(atualizada.nome);								// Título da aba e caminho com o nome novo
	if (nomeMudou) atualizarArvore();									// O nome mudou: a barra lateral mostra o nome novo (e pode reordenar; função do arvore.js)
	if (nomeVazio) mostrarEstado(AVISO_NOME_VAZIO, true);				// Texto salvo, mas o nome apagado não vale
	else mostrarEstado("Salvo");										// Tudo certo
}

// Função que agenda o salvamento para depois de uma pausa na digitação (cada tecla reinicia a espera)
function agendarSalvamento() {
	mostrarEstado("Salvando…");											// Avisa que há algo ainda não salvo
	clearTimeout(temporizadorSalvar);									// Reinicia a espera
	temporizadorSalvar = setTimeout(salvarAgora, ATRASO_SALVAR);		// Salva depois da pausa
}

/* ---------- Ler e editar ---------- */
// Função que monta a anotação formatada (Markdown) dentro da área de leitura
function mostrarLeitura() {
	campoLeitura.replaceChildren();										// Esvazia a leitura
	// Anotação vazia: mostra uma dica em vez de uma área em branco
	if (campoTexto.value.trim() === "") {
		const vazio = document.createElement("p");						// Parágrafo da dica
		vazio.className = "vazio";										// O CSS deixa a dica apagada
		vazio.textContent = "Anotação vazia. Use o botão Editar para escrever.";	// Texto da dica
		campoLeitura.appendChild(vazio);								// Coloca a dica
		return;															// Nada mais a fazer
	}
	// O interpretador não deveria falhar, mas, se falhar, o texto continua legível
	try {
		campoLeitura.appendChild(montarMarkdown(campoTexto.value));		// Texto formatado (função do markdown.js)
		prepararAnexosNaLeitura(campoLeitura);							// Imagens e cartões dos arquivos anexados no lugar das marcas (função do anexos.js)
	} catch (erro) {
		const simples = document.createElement("p");					// Parágrafo com o texto sem formatação
		simples.textContent = campoTexto.value;							// Texto puro (textContent: texto seguro)
		campoLeitura.replaceChildren(simples);							// Mostra o texto como está
	}
}

// Função que troca entre ler (anotação formatada) e editar (campo de texto); "salvar" false é só para a abertura da página, quando não há nada a salvar
function definirModo(modo, salvar) {
	if (modo === "ler") {												// Indo para a leitura
		if (salvar !== false) salvarAgora();							// Salva o que estiver pendente antes de formatar
		mostrarLeitura();												// Monta o texto formatado
		campoTexto.hidden = true;										// Esconde o campo
		campoLeitura.hidden = false;									// Mostra a leitura
	} else {															// Indo para a edição
		campoLeitura.hidden = true;										// Esconde a leitura
		campoTexto.hidden = false;										// Mostra o campo
		ajustarAltura(campoTexto);										// Campo do tamanho do texto (só dá para medir com o campo à mostra)
	}
	modoAtual = modo;													// Guarda o modo
	botaoLer.setAttribute("aria-pressed", String(modo === "ler"));		// Avisa os leitores de tela qual botão está ligado
	botaoEditar.setAttribute("aria-pressed", String(modo === "editar"));	// O mesmo para o outro botão
}

// Função que devolve a posição (em letras) onde a linha de número "linha" começa no texto
function posicaoDaLinha(texto, linha) {
	const linhas = texto.split("\n");									// Linhas do texto
	let posicao = 0;													// Letras antes da linha pedida
	for (let i = 0; i < linha && i < linhas.length; i++) posicao += linhas[i].length + 1;	// Soma o tamanho das linhas de antes (mais a quebra de cada uma)
	return Math.min(posicao, texto.length);								// Nunca passa do fim do texto
}

// Função que mede a que altura (a partir do topo do campo) fica a linha onde está a posição pedida, já considerando as quebras de linha automáticas
function alturaAteAPosicao(campo, posicao) {
	const estilo = getComputedStyle(campo);								// Estilo do campo (o espelho precisa ser igual)
	const espelho = document.createElement("div");						// Cópia invisível do campo, só para medir
	espelho.style.cssText = "position:absolute;visibility:hidden;left:-9999px;top:0;white-space:pre-wrap;overflow-wrap:anywhere;";	// Fora da tela e com a mesma quebra de linha do campo
	["boxSizing", "width", "paddingTop", "paddingBottom", "paddingLeft", "paddingRight", "borderTopWidth", "borderLeftWidth", "fontFamily", "fontSize", "fontWeight", "fontStyle", "letterSpacing", "lineHeight", "tabSize"].forEach(function (propriedade) {	// Para cada propriedade que muda o tamanho do texto
		espelho.style[propriedade] = estilo[propriedade];				// Copia do campo
	});
	espelho.textContent = campo.value.slice(0, posicao);				// O texto até a posição
	const marca = document.createElement("span");						// Marca no ponto onde está a posição
	marca.textContent = "|";											// Uma letra qualquer, só para a marca ter altura
	espelho.appendChild(marca);											// Coloca a marca depois do texto
	document.body.appendChild(espelho);									// Põe o espelho na página para o navegador calcular
	const altura = marca.offsetTop;										// Altura da marca dentro do espelho
	espelho.remove();													// Tira o espelho
	return altura;														// Altura da linha
}

// Função que abre a edição com o cursor na posição pedida; "yDaTela" é onde, na janela, a linha do cursor deve ficar (null: só garante que o cursor apareça)
function abrirEdicao(posicao, yDaTela) {
	definirModo("editar");												// Mostra o campo
	campoTexto.focus({ preventScroll: true });							// Foco no campo, sem o navegador rolar a página por conta própria
	campoTexto.setSelectionRange(posicao, posicao);						// Cursor na posição
	const yDoCursor = campoTexto.getBoundingClientRect().top + window.scrollY + alturaAteAPosicao(campoTexto, posicao);	// Altura do cursor na página inteira
	if (yDaTela !== null) {												// Pediram um lugar na janela (clique no texto): a linha fica onde estava o dedo ou o mouse
		window.scrollTo(0, Math.max(0, yDoCursor - yDaTela));			// Rola para a linha ficar nesse lugar
	} else {															// Sem lugar pedido
		const naTela = yDoCursor - window.scrollY;						// Onde o cursor está na janela
		if (naTela < 80 || naTela > window.innerHeight - 80) window.scrollTo(0, Math.max(0, yDoCursor - window.innerHeight * 0.6));	// Fora da janela: rola até ele aparecer
	}
}

// Função que marca ou desmarca a tarefa da linha pedida no texto (troca o "[ ]" por "[x]" ou o contrário); devolve false se a linha não for de tarefa
function alternarTarefa(linha, feita) {
	const linhas = campoTexto.value.split("\n");						// Linhas do texto
	const achado = /^((?:[ \t]*>)*[ \t]*(?:[-*+]|\d{1,9}[.)])[ \t]+\[)[ xX](\].*)$/.exec(linhas[linha] === undefined ? "" : linhas[linha]);	// Linha de tarefa (pode estar dentro de citação)
	if (!achado) return false;											// Não é tarefa: nada a fazer
	linhas[linha] = achado[1] + (feita ? "x" : " ") + achado[2];		// Troca só a letra de dentro dos colchetes
	campoTexto.value = linhas.join("\n");								// Devolve o texto ao campo
	agendarSalvamento();												// Salva depois de uma pausa
	return true;														// Deu certo
}

// Botão "Ler": mostra a anotação formatada
botaoLer.addEventListener("click", function () {						// Evento de clique
	definirModo("ler");													// Salva e formata
});

// Botão "Editar": abre o campo de texto com o cursor no fim do texto
botaoEditar.addEventListener("click", function () {						// Evento de clique
	abrirEdicao(campoTexto.value.length, null);							// Cursor no fim
});

// Clique na anotação formatada: caixinha de tarefa marca no texto; link abre normalmente; arquivo anexado abre o visualizador (quem cuida é o anexos.js); qualquer outro lugar abre a edição, com o cursor na linha clicada
campoLeitura.addEventListener("click", function (evento) {				// Evento de clique
	const alvo = evento.target;											// Elemento clicado
	if (alvo.closest("a")) return;										// Link: o navegador abre
	if (alvo.closest(".anexo, .anexo-faltando")) return;				// Arquivo anexado: o anexos.js abre o visualizador
	// Caixinha de tarefa: marca ou desmarca também no texto
	if (alvo.matches('input[type="checkbox"]')) {
		const item = alvo.closest("li");								// Item da tarefa
		if (!item || !alternarTarefa(Number(item.dataset.linha), alvo.checked)) {	// Não foi possível acertar o texto
			evento.preventDefault();									// A caixinha volta ao que estava
			return;														// Nada mais a fazer
		}
		item.classList.toggle("feita", alvo.checked);					// O CSS risca o texto das tarefas feitas
		return;															// Nada mais a fazer
	}
	if (String(window.getSelection()) !== "") return;					// Quem selecionou texto (para copiar) não quer editar
	const bloco = alvo.closest("[data-linha]");							// Bloco clicado (parágrafo, título, item...)
	const posicao = bloco ? posicaoDaLinha(campoTexto.value, Number(bloco.dataset.linha)) : campoTexto.value.length;	// Começo da linha do bloco (ou o fim do texto, se clicou fora de qualquer bloco)
	abrirEdicao(posicao, evento.clientY);								// Abre a edição com a linha onde estava o clique
});

/* ---------- Anexos (imagens e PDFs) ---------- */
// Função que devolve o pedido dos arquivos que vão para o texto aberto: eles entram na pasta da nota aberta (ou direto no planeta) e a referência vai para o texto dela
function pedidoParaOTexto() {
	const nota = tipoAtual === "nota" ? buscarNota(anotacaoId) : null;	// A nota aberta (ou null)
	return { pastaId: nota && nota.pastaId ? nota.pastaId : null, inserir: true, itemId: anotacaoId };	// Pedido
}

// Função que põe no texto as referências recebidas, uma por linha: na edição, onde está o cursor; na leitura, no fim do texto (num parágrafo novo)
function inserirReferencias(referencias) {
	if (anotacaoId === null || referencias.length === 0) return;		// Nada aberto ou nada a pôr
	const texto = campoTexto.value;										// Texto atual
	const editando = modoAtual === "editar";							// Está no modo de edição?
	const inicio = editando ? campoTexto.selectionStart : texto.length;	// Onde começa o trecho trocado (o cursor, ou o fim)
	const fim = editando ? campoTexto.selectionEnd : texto.length;		// Onde termina (texto selecionado é trocado pelas referências)
	const antes = texto.slice(0, inicio);								// Texto antes
	const depois = texto.slice(fim);									// Texto depois
	let bloco = referencias.join("\n");									// Uma referência por linha
	if (editando) {														// Na edição
		if (antes !== "" && !antes.endsWith("\n")) bloco = "\n" + bloco;	// Começa numa linha nova
		if (depois !== "" && !depois.startsWith("\n")) bloco += "\n";	// O texto de depois continua na linha de baixo
	} else if (antes.trim() !== "") {									// Na leitura, com texto antes
		bloco = (antes.endsWith("\n\n") ? "" : (antes.endsWith("\n") ? "\n" : "\n\n")) + bloco;	// Um parágrafo novo no fim
	}
	campoTexto.setRangeText(bloco, inicio, fim, "end");					// Põe as referências (o cursor fica depois delas)
	ajustarAltura(campoTexto);											// Campo do tamanho do texto
	if (!editando) mostrarLeitura();									// Na leitura, as imagens já aparecem
	salvarAgora();														// Salva na hora
}

// Função chamada pelo anexos.js quando os arquivos terminam de ser anexados: mostra os arquivos na barra lateral e, se foi pedido, põe as referências no texto
function aoAnexarArquivos(fichas, pedido) {
	if (pedido.pastaId) abrirPastasAteAqui(pedido.pastaId);				// A pasta dos arquivos fica aberta, para eles aparecerem (função do arvore.js)
	atualizarArvore();													// Redesenha a barra lateral (função do arvore.js)
	if (pedido.inserir && pedido.itemId === anotacaoId) inserirReferencias(fichas.map(textoDaReferencia));	// Referências no texto (só se ainda é o mesmo item aberto; textoDaReferencia é do anexos.js)
}

// Função que põe no texto a referência de um arquivo que já está na barra lateral ("Inserir no texto" das ações do arquivo)
function inserirAnexoNoTexto(id) {
	const ficha = carregar().arquivos.find(function (a) { return a.id === id; });	// A ficha do arquivo (função do dados.js)
	if (!ficha) {														// Apagado em outra aba
		atualizarArvore();												// Mostra a barra lateral como está de verdade
		return;															// Para aqui
	}
	inserirReferencias([textoDaReferencia(ficha)]);						// Põe a referência
}

// Botão "Anexar": abre o seletor de arquivos; os arquivos entram junto do item aberto e a referência vai para o texto
botaoAnexar.addEventListener("click", function () {						// Evento de clique
	escolherArquivos(pedidoParaOTexto());								// Abre o seletor (função do anexos.js)
});

/* ---------- Eventos dos campos ---------- */
// Digitação no nome: nome é uma linha só (quebras viram espaço), o campo acompanha a altura e o salvamento é agendado
campoNome.addEventListener("input", function () {						// Evento disparado a cada alteração do nome
	if (/[\r\n]/.test(campoNome.value)) campoNome.value = campoNome.value.replace(/\s*[\r\n]+\s*/g, " ");	// Texto colado com quebras de linha: troca por espaço
	ajustarAltura(campoNome);											// Campo do tamanho do nome
	agendarSalvamento();												// Salva depois da pausa
});

// Digitação no texto: o campo acompanha a altura e o salvamento é agendado
campoTexto.addEventListener("input", function () {						// Evento disparado a cada alteração do texto
	ajustarAltura(campoTexto);											// Campo do tamanho do texto
	agendarSalvamento();												// Salva depois da pausa
});

// Enter no nome: em vez de quebrar a linha, passa para o texto
campoNome.addEventListener("keydown", function (evento) {				// Evento de tecla no campo do nome
	if (evento.key !== "Enter" || evento.isComposing) return;			// Outras teclas (e a escolha de letras acentuadas em teclados especiais) seguem normalmente
	evento.preventDefault();											// Impede a quebra de linha
	campoTexto.focus();													// Vai para o texto
});

// Ao sair do campo do nome: salva e, se o nome ficou vazio, devolve o nome anterior
campoNome.addEventListener("blur", function () {						// Evento disparado quando o campo perde o foco
	salvarAgora();														// Salva o que estiver pendente
	if (campoNome.value.trim() === "") {								// Nome vazio não vale
		campoNome.value = nomeSalvo;									// Devolve o nome salvo
		ajustarAltura(campoNome);										// Campo do tamanho do nome
		if (campoEstado.textContent === AVISO_NOME_VAZIO) mostrarEstado("Salvo");	// O nome voltou: o aviso não faz mais sentido
	}
});

// Ao sair do campo do texto: salva o que estiver pendente
campoTexto.addEventListener("blur", salvarAgora);						// Evento disparado quando o campo perde o foco

/* ---------- Salvar ao sair ---------- */
// Quando a aba some (troca de aba, minimiza, fecha), salva o que estiver pendente
document.addEventListener("visibilitychange", function () {				// Evento disparado quando a aba aparece ou some
	if (document.visibilityState === "hidden") salvarAgora();			// Aba escondida: salva
});

// Quando a página vai embora (link, botão voltar, fechar), salva o que estiver pendente
window.addEventListener("pagehide", salvarAgora);						// Evento disparado ao sair da página

// Quando a janela muda de tamanho, o texto quebra em outros lugares: acerta a altura dos campos
window.addEventListener("resize", function () {							// Evento disparado quando a janela muda de tamanho
	ajustarAltura(campoNome);											// Campo do nome
	ajustarAltura(campoTexto);											// Campo do texto
});

// Quando a fonte termina de carregar, as quebras de linha podem mudar: acerta a altura dos campos
document.fonts.ready.then(function () {									// Promessa que se cumpre quando as fontes estão prontas
	ajustarAltura(campoNome);											// Campo do nome
	ajustarAltura(campoTexto);											// Campo do texto
});

// Se a página voltou do "cache de ida e volta" do navegador e o que está aberto mudou enquanto isso (por exemplo, em outra aba), recarrega
window.addEventListener("pageshow", function (evento) {					// Evento disparado quando a página é mostrada
	if (!evento.persisted || anotacaoId === null) return;				// Só importa para páginas vindas do cache e com algo aberto
	const salvo = buscarItemAberto();									// Como o item aberto está salvo agora
	if (!salvo || salvo.nome !== nomeSalvo || (salvo.texto || "") !== textoSalvo) location.reload();	// Diferente do que a tela mostra: recarrega
});

/* ---------- Voltar ---------- */
// Função que diz se a página anterior do histórico é exatamente o destino (então basta voltar no histórico, sem criar uma entrada nova)
function veioDoDestino(destino) {
	if (!document.referrer) return false;								// Sem página anterior conhecida
	try {	// Endereços inválidos não podem quebrar a página
		const origem = new URL(document.referrer);						// Endereço da página de onde viemos
		const alvo = new URL(destino, location.href);					// Endereço do destino
		return origem.origin === alvo.origin && origem.pathname === alvo.pathname && origem.search === alvo.search;	// Mesmo site, mesma página e mesmos parâmetros
	} catch (erro) {
		return false;													// Endereço inválido: não veio do destino
	}
}

// Função que volta ao destino: pelo histórico, se viemos dele, ou abrindo o endereço ("substituir" true troca esta página no histórico em vez de empilhar uma nova)
function voltar(substituir) {
	salvarAgora();														// Garante que nada digitado se perde
	if (veioDoDestino(destinoVoltar) && history.length > 1) {			// Viemos do destino e há para onde voltar
		history.back();													// Volta no histórico (o botão "voltar" do navegador faria o mesmo)
	} else if (substituir) {											// Pediram para não deixar esta página no histórico
		location.replace(destinoVoltar);								// Abre o destino no lugar desta página
	} else {
		location.href = destinoVoltar;									// Abre o destino
	}
}

// Clique no botão de voltar: usa a função acima (com teclas especiais, como Ctrl, deixa o navegador abrir o link do jeito dele)
botaoVoltar.addEventListener("click", function (evento) {				// Evento de clique
	if (evento.button !== 0 || evento.ctrlKey || evento.shiftKey || evento.altKey || evento.metaKey) return;	// Clique especial: ignora
	evento.preventDefault();											// Impede o navegador de abrir o link por conta própria
	voltar();															// Volta
});

/* ---------- Apagar ---------- */
// Função que confere se o que está aberto no cartão ainda existe; se foi apagado (por exemplo, em outra aba), abre a anotação principal e devolve true; senão devolve false
function reabrirSeItemSumiu() {
	if (buscarItemAberto() !== null) return false;						// Ainda existe: nada a fazer
	clearTimeout(temporizadorSalvar);									// Cancela qualquer salvamento que estivesse esperando
	temporizadorSalvar = null;											// Anota que não há mais temporizador
	anotacaoId = null;													// Desliga o salvamento (o item não existe mais; senão ele tentaria salvar de novo)
	abrirItem("planeta", planetaAbertoId);								// Abre a anotação principal (a barra lateral é redesenhada junto)
	return true;														// Avisa que reabriu
}

// Função que devolve os ids dos arquivos que vão embora junto com um item (o próprio arquivo, os da pasta e das subpastas, ou todos os do planeta)
function arquivosQueVaoJunto(tipo, id) {
	const dados = carregar();											// Tudo o que está salvo (função do dados.js)
	if (tipo === "arquivo") return [id];								// O próprio arquivo
	if (tipo === "planeta") return dados.arquivos.filter(function (a) { return a.planetaId === id; }).map(function (a) { return a.id; });	// Todos os do planeta
	if (tipo === "pasta") {												// Os da pasta e das pastas de dentro dela
		const pastas = idsDaPastaEDescendentes(dados, id);				// A pasta e as de dentro (função do dados.js)
		return dados.arquivos.filter(function (a) { return pastas.has(a.pastaId); }).map(function (a) { return a.id; });	// Arquivos dessas pastas
	}
	return [];															// Uma nota não tem arquivos dentro
}

// Função que apaga o conteúdo dos arquivos no IndexedDB, sem esperar (se falhar, a faxina do arquivos.js apaga depois)
function apagarConteudos(ids) {
	ids.forEach(function (id) { apagarConteudo(id).catch(function () {}); });	// Apaga cada um (função do arquivos.js)
}

// Função que mostra, na janelinha de confirmação, o que será apagado (o planeta, uma nota, uma pasta ou um arquivo) e abre a janelinha
function pedirApagar(tipo, id) {
	salvarAgora();														// Salva o que estiver pendente (para a janelinha mostrar o nome de agora)
	const dados = carregar();											// Tudo o que está salvo (função do dados.js)
	const listas = { planeta: dados.planetas, nota: dados.notas, pasta: dados.pastas, arquivo: dados.arquivos };	// Onde procurar cada tipo
	const item = listas[tipo].find(function (x) { return x.id === id; });	// O que será apagado
	// Uma nota ou pasta que já foi apagada (em outra aba) não tem o que perguntar: só mostra a barra lateral como está de verdade
	if (!item && tipo !== "planeta") {
		if (!reabrirSeItemSumiu()) atualizarArvore();					// Se era o item aberto, abre a anotação principal; senão só redesenha a barra lateral (função do arvore.js)
		return;															// Nada mais a fazer
	}
	// A anotação já apagada em outra aba ainda pode ser "apagada": a pergunta usa o nome que está na tela e confirmar só volta ao sistema
	const nomeDoItem = item ? item.nome : nomeSalvo;					// Nome para a pergunta
	const dentro = tipo === "pasta" ? contarConteudoDaPasta(id) : (tipo === "planeta" ? contarConteudoDoPlaneta(id) : { pastas: 0, notas: 0 });	// O que há dentro (só o planeta e as pastas têm conteúdo; função do dados.js)
	const conteudo = descreverConteudo(dentro);							// Frase com o que há dentro (vazia se não há nada)
	alvoDoApagar = { tipo: tipo, id: id };								// Guarda o que a janelinha vai apagar
	const perguntas = { planeta: "Apagar esta anotação?", nota: "Apagar esta nota?", pasta: "Apagar esta pasta?", arquivo: "Apagar este arquivo?" };	// Pergunta de cada tipo
	tituloDoApagar.textContent = perguntas[tipo];						// Pergunta (textContent: texto seguro)
	dialogoNome.textContent = "“" + nomeDoItem + "”";					// Nome na pergunta (textContent: texto seguro)
	if (tipo === "arquivo") restoDoApagar.textContent = " será apagado para sempre. Onde ele aparece no texto, vai ficar o aviso “Arquivo apagado”. Não dá para desfazer.";	// Arquivo (palavra masculina) e o que acontece no texto
	else restoDoApagar.textContent = " será apagada para sempre" + (conteudo ? ", junto com " + conteudo : "") + ". Não dá para desfazer.";	// Resto da frase, dizendo o que mais vai junto
	dialogoApagar.showModal();											// Abre a janelinha, travando a página de trás (o foco vai para "Cancelar")
}

// Função que apaga o que a janelinha mostrou: o planeta leva de volta ao sistema (e as pastas e notas dele vão junto); uma nota ou pasta some da barra lateral e, se o que estava aberto sumiu junto, abre a anotação principal
function apagarAlvo() {
	const alvo = alvoDoApagar;											// O que será apagado
	if (!alvo) return;													// Nada escolhido: nada a fazer
	alvoDoApagar = null;												// Esta confirmação é usada uma vez só
	const conteudos = arquivosQueVaoJunto(alvo.tipo, alvo.id);			// Arquivos que vão embora junto (o conteúdo deles é apagado depois das fichas)
	// Apagar o planeta: é o que o botão "Apagar anotação" faz
	if (alvo.tipo === "planeta") {
		const idAberto = anotacaoId;									// Guarda o id aberto, para voltar atrás se a gravação falhar
		clearTimeout(temporizadorSalvar);								// Cancela qualquer salvamento que estivesse esperando
		temporizadorSalvar = null;										// Anota que não há mais temporizador
		anotacaoId = null;												// Desliga o salvamento (senão ele recriaria a anotação ao sair da página)
		// O localStorage pode recusar a gravação
		try {
			deletarPlaneta(alvo.id);									// Apaga a anotação, com as pastas, notas e arquivos dela (função do dados.js)
		} catch (erro) {
			anotacaoId = idAberto;										// Não apagou: a anotação continua aberta e editável
			dialogoApagar.close();										// Fecha a janelinha
			mostrarEstado("Não foi possível apagar (armazenamento indisponível?)", true);	// Avisa o problema
			return;														// Fica na página
		}
		apagarConteudos(conteudos);										// Apaga o conteúdo dos arquivos dela
		dialogoApagar.close();											// Fecha a janelinha
		voltar(true);													// Volta ao sistema (sem deixar a anotação apagada no histórico)
		return;															// Nada mais a fazer
	}
	// Apagar uma nota, uma pasta (com tudo o que há dentro dela) ou um arquivo
	// O localStorage pode recusar a gravação
	try {
		if (alvo.tipo === "pasta") deletarPasta(alvo.id);				// Apaga a pasta e o que há dentro dela (função do dados.js)
		else if (alvo.tipo === "arquivo") deletarArquivo(alvo.id);		// Apaga a ficha do arquivo (função do dados.js)
		else deletarNota(alvo.id);										// Apaga a nota (função do dados.js)
	} catch (erro) {
		dialogoApagar.close();											// Fecha a janelinha
		mostrarEstado("Não foi possível apagar (armazenamento indisponível?)", true);	// Avisa o problema
		return;															// Fica na página
	}
	apagarConteudos(conteudos);											// Apaga o conteúdo dos arquivos que foram junto
	dialogoApagar.close();												// Fecha a janelinha
	// A nota aberta pode ter sido apagada (ela mesma ou a pasta dela): então abre a anotação principal; senão só redesenha a barra lateral
	if (!reabrirSeItemSumiu()) {										// O item aberto continua existindo
		atualizarArvore();												// Redesenha a barra lateral (função do arvore.js)
		if (conteudos.length > 0 && modoAtual === "ler") mostrarLeitura();	// Imagens apagadas que apareciam no texto viram o aviso "Arquivo apagado"
	}
	// O botão de onde a janelinha foi aberta (os três pontinhos do item apagado) sumiu: o foco não pode ficar perdido
	if (document.activeElement === null || document.activeElement === document.body) focarNoPlanetaDaArvore();	// Foco na anotação principal da barra lateral (função do arvore.js)
}

// Botão "Apagar" do rodapé: pergunta se pode apagar o que está aberto (a anotação ou a nota)
botaoApagar.addEventListener("click", function () {						// Evento de clique
	pedirApagar(tipoAtual, anotacaoId);									// Abre a janelinha de confirmação
});

// Botão "Cancelar": fecha a janelinha sem apagar nada
botaoCancelarApagar.addEventListener("click", function () {				// Evento de clique
	dialogoApagar.close();												// Fecha a janelinha (o foco volta para o botão de onde ela foi aberta)
});

// Clique no fundo escuro (fora do conteúdo): também cancela
dialogoApagar.addEventListener("click", function (evento) {				// Evento de clique na janelinha
	if (evento.target === dialogoApagar) dialogoApagar.close();			// O alvo é a própria janelinha só quando o clique foi no fundo
});

// Quando a janelinha fecha (por qualquer motivo, até com Esc): esquece o que ela ia apagar
dialogoApagar.addEventListener("close", function () {					// Evento disparado quando a janelinha fecha
	alvoDoApagar = null;												// Nada mais a apagar
});

// Botão "Apagar" da janelinha: confirma
botaoConfirmarApagar.addEventListener("click", apagarAlvo);				// Evento de clique

// Teclas da página: Esc sai do campo (ou, fora dos campos, volta) e Ctrl+S salva na hora
document.addEventListener("keydown", function (evento) {				// Evento de tecla pressionada
	// Ctrl+S (ou Cmd+S): em vez de abrir "Salvar página", salva a anotação agora
	if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === "s") {
		evento.preventDefault();										// Impede a janela "Salvar página como…" do navegador
		salvarAgora();													// Salva agora
		return;															// Nada mais a fazer
	}
	if (evento.key !== "Escape") return;								// As outras teclas seguem normalmente
	if (document.querySelector("dialog[open]")) return;					// Com alguma janelinha aberta, o Esc só a fecha (o navegador faz isso sozinho)
	const ativo = document.activeElement;								// Elemento com o foco agora
	// Esc no texto: volta a mostrar a anotação formatada (isso também salva); um segundo Esc volta ao sistema
	if (ativo === campoTexto) {
		definirModo("ler");												// Salva e formata
		botaoEditar.focus();											// O foco vai para o botão "Editar" (o campo sumiu)
		return;															// Não volta ainda
	}
	// Esc no nome: só sai do campo (isso também salva); um segundo Esc volta
	if (ativo === campoNome) {
		ativo.blur();													// Tira o foco do campo
		return;															// Não volta ainda
	}
	voltar();															// Esc fora dos campos volta
});

/* ---------- Início ---------- */
mostrarAnotacao();														// Monta a página assim que ela abre