/* Anexos da página da anotação: escolher, colar e arrastar imagens e PDFs; mostrar as imagens e os cartões dos arquivos dentro da anotação formatada; e o visualizador de tela cheia (usa dados.js e arquivos.js; quem diz onde o arquivo entra e o que fazer depois é o anotacao.js, pela iniciarAnexos) */

/* ---------- Elementos e constantes ---------- */
const seletorDeArquivos = document.querySelector("#escolher-arquivos");		// <input type="file"> invisível (os botões "Anexar" e "+ Arquivo" o acionam)
const visualizador = document.querySelector("#visualizador");				// Janela de tela cheia (<dialog>) que mostra um arquivo
const nomeNoVisualizador = document.querySelector("#visualizador-nome");	// Nome do arquivo no topo do visualizador
const infoNoVisualizador = document.querySelector("#visualizador-info");	// Formato e tamanho do arquivo
const corpoDoVisualizador = document.querySelector("#visualizador-corpo");	// Onde a imagem ou o PDF aparecem
const linkAbrirArquivo = document.querySelector("#visualizador-abrir");		// Link "Abrir" (abre o arquivo numa aba nova)
const linkBaixarArquivo = document.querySelector("#visualizador-baixar");	// Link "Baixar"
const botaoCompartilharArquivo = document.querySelector("#visualizador-compartilhar");	// Botão "Compartilhar" (só nos aparelhos que permitem)
const botaoFecharVisualizador = document.querySelector("#visualizador-fechar");	// Botão "Fechar"
const MARGEM_PARA_CARREGAR = "800px 0px";									// As imagens da anotação carregam quando chegam a 800px da janela (e são soltas quando se afastam disso)
const PDF_DENTRO_DA_PAGINA = navigator.pdfViewerEnabled === true && window.matchMedia("(pointer: fine)").matches;	// O navegador mostra PDF dentro da página? (no celular, em geral, não: lá o PDF abre em outro app)

/* ---------- Estado ---------- */
let anexosPlanetaId = null;													// Planeta da página (os arquivos novos entram nele)
let anexosAcoes = null;														// Funções do anotacao.js: { pedidoParaOTexto, aoAnexar, avisar }
let pedidoDeAnexo = null;													// O que fazer com os arquivos escolhidos: { pastaId, inserir, itemId }
let anexandoAgora = false;													// Há arquivos sendo anexados agora? (evita duas levas ao mesmo tempo)
let observadorDeImagens = null;												// IntersectionObserver que carrega e solta as imagens da anotação
const enderecosDaLeitura = new Map();										// Imagem da anotação → endereço temporário (blob:) do conteúdo dela
let arquivoNoVisualizador = null;											// Id do arquivo aberto no visualizador (null: fechado)
let enderecoNoVisualizador = null;											// Endereço temporário do arquivo aberto no visualizador
let arquivoParaCompartilhar = null;											// O arquivo aberto, pronto para o "Compartilhar" (File)

/* ---------- Anexar ---------- */
// Função que abre o seletor de arquivos do sistema; "pedido" diz { pastaId, inserir, itemId }: a pasta onde os arquivos entram, se a referência vai para o texto e de qual nota (ou anotação) é esse texto
function escolherArquivos(pedido) {
	if (anexandoAgora) {													// Ainda anexando a leva anterior
		anexosAcoes.avisar("Espere terminar de anexar os arquivos anteriores.", true);	// Avisa
		return;																// Para aqui
	}
	pedidoDeAnexo = pedido;													// Guarda o pedido para quando o usuário escolher
	seletorDeArquivos.value = "";											// Permite escolher o mesmo arquivo de novo
	seletorDeArquivos.click();												// Abre o seletor (no celular: câmera, galeria ou arquivos)
}

// Função que anexa uma lista de arquivos, um por vez, mostrando o progresso; no fim, entrega as fichas ao anotacao.js
async function anexarLista(arquivos, pedido) {
	if (arquivos.length === 0) return;										// Nada a anexar
	if (anexandoAgora) {													// Ainda anexando a leva anterior
		anexosAcoes.avisar("Espere terminar de anexar os arquivos anteriores.", true);	// Avisa
		return;																// Para aqui
	}
	anexandoAgora = true;													// Começa
	const fichas = [];														// Arquivos anexados
	const problemas = [];													// Frases dos arquivos que não entraram
	for (let i = 0; i < arquivos.length; i++) {							// Um por vez (no celular, abrir várias fotos juntas gastaria memória demais)
		anexosAcoes.avisar(arquivos.length === 1 ? "Anexando…" : "Anexando " + (i + 1) + " de " + arquivos.length + "…", false);	// Progresso
		// Cada arquivo pode falhar sozinho (formato, tamanho, espaço) sem impedir os outros
		try {
			fichas.push(await anexarArquivo(arquivos[i], anexosPlanetaId, pedido.pastaId || null));	// Anexa (função do arquivos.js)
		} catch (erro) {
			problemas.push(erro.message);									// Guarda a frase do problema
		}
	}
	anexandoAgora = false;													// Terminou
	if (fichas.length > 0) anexosAcoes.aoAnexar(fichas, pedido);			// O anotacao.js põe as referências no texto e redesenha a barra lateral
	if (problemas.length > 0) {												// Algo não entrou
		const entraram = fichas.length === 0 ? "" : (fichas.length === 1 ? "1 arquivo anexado. " : fichas.length + " arquivos anexados. ");	// O que deu certo (se algo deu)
		anexosAcoes.avisar(entraram + problemas[0] + (problemas.length > 1 ? " (e mais " + (problemas.length - 1) + " com problema)" : ""), true);	// Mostra o que entrou e o primeiro problema
	} else {
		anexosAcoes.avisar(fichas.length === 1 ? "Arquivo anexado" : fichas.length + " arquivos anexados", false);	// Tudo certo
	}
}

// Quando o usuário escolhe os arquivos no seletor do sistema: anexa todos
seletorDeArquivos.addEventListener("change", function () {					// Evento de escolha
	const arquivos = Array.from(seletorDeArquivos.files || []);				// Arquivos escolhidos
	const pedido = pedidoDeAnexo || { pastaId: null, inserir: false };		// O pedido guardado
	pedidoDeAnexo = null;													// Usado uma vez só
	anexarLista(arquivos, pedido);											// Anexa
});

// Função que monta o texto em Markdown que aponta para um arquivo: "![nome](anexo:id)" para imagens e "[nome](anexo:id)" para os outros
function textoDaReferencia(ficha) {
	const nome = ficha.nome.replace(/[\\\[\]]/g, "\\$&");					// Protege "\", "[" e "]" do nome (senão eles fechariam os colchetes)
	return (ehImagem(ficha.tipo) ? "!" : "") + "[" + nome + "](anexo:" + ficha.id + ")";	// Referência pronta
}

// Função que diz se um arrastar traz arquivos (e não um texto arrastado de dentro da página)
function trazArquivos(evento) {
	return Boolean(evento.dataTransfer) && Array.from(evento.dataTransfer.types || []).includes("Files");	// Há arquivos no arrastar?
}

/* ---------- Anexos na anotação formatada ---------- */
// Função que solta as imagens da anotação formatada anterior (os endereços temporários e o observador)
function liberarAnexosDaLeitura() {
	if (observadorDeImagens) observadorDeImagens.disconnect();				// Para de observar
	enderecosDaLeitura.forEach(function (endereco) { URL.revokeObjectURL(endereco); });	// Libera cada endereço
	enderecosDaLeitura.clear();												// Esvazia a lista
}

// Função que devolve o observador das imagens (criado na primeira vez); null se o navegador não tiver IntersectionObserver
function observadorDaLeitura() {
	if (observadorDeImagens) return observadorDeImagens;					// Já existe
	if (!("IntersectionObserver" in window)) return null;					// Navegador antigo: as imagens carregam todas de uma vez
	observadorDeImagens = new IntersectionObserver(function (entradas) {	// Chamado quando uma imagem chega perto da janela ou se afasta dela
		entradas.forEach(function (entrada) {								// Para cada imagem que mudou
			if (entrada.isIntersecting) carregarImagemDoAnexo(entrada.target);	// Chegou perto: carrega
			else soltarImagemDoAnexo(entrada.target);						// Afastou-se: solta (economiza memória no celular)
		});
	}, { rootMargin: MARGEM_PARA_CARREGAR });								// Margem em volta da janela
	return observadorDeImagens;												// Observador pronto
}

// Função que carrega o conteúdo de uma imagem da anotação (lê do IndexedDB e põe no <img>)
async function carregarImagemDoAnexo(imagem) {
	if (enderecosDaLeitura.has(imagem) || imagem.dataset.carregando === "1") return;	// Já carregada ou carregando
	imagem.dataset.carregando = "1";										// Marca que está carregando
	const anexo = imagem.closest(".anexo");									// O botão em volta da imagem
	let blob = null;														// Conteúdo
	// O armazenamento pode estar indisponível
	try {
		blob = await lerConteudo(anexo.dataset.anexoId);					// Lê (função do arquivos.js)
	} catch (erro) {
		blob = null;														// Trata como ausente
	}
	delete imagem.dataset.carregando;										// Terminou de carregar
	if (!imagem.isConnected) return;										// A anotação foi redesenhada enquanto isso: nada a fazer
	if (!blob) {															// O conteúdo não está neste aparelho
		marcarIndisponivel(anexo);											// Mostra o aviso no lugar da imagem
		return;																// Para aqui
	}
	if (enderecosDaLeitura.has(imagem)) return;								// Já carregada por outro caminho
	const endereco = URL.createObjectURL(blob);								// Endereço temporário do conteúdo
	enderecosDaLeitura.set(imagem, endereco);								// Guarda (para soltar depois)
	imagem.src = endereco;													// Mostra a imagem
}

// Função que solta uma imagem que se afastou da janela (o espaço dela continua reservado; ela carrega de novo quando voltar)
function soltarImagemDoAnexo(imagem) {
	const endereco = enderecosDaLeitura.get(imagem);						// Endereço da imagem (ou undefined)
	if (!endereco) return;													// Não estava carregada
	enderecosDaLeitura.delete(imagem);										// Tira da lista
	imagem.removeAttribute("src");											// Tira a imagem
	URL.revokeObjectURL(endereco);											// Libera o endereço
}

// Função que troca o conteúdo de um anexo pelo aviso de que o arquivo não está neste aparelho (veio de um backup leve, por exemplo)
function marcarIndisponivel(anexo) {
	const nome = anexo.dataset.anexoNome || "arquivo";						// Nome do arquivo
	anexo.classList.add("indisponivel");									// O CSS desenha o aviso
	anexo.replaceChildren(document.createTextNode("“" + nome + "” não está neste aparelho. Importe um backup completo para trazê-lo."));	// Texto do aviso (texto seguro)
}

// Função que monta uma imagem anexada (um botão com a imagem, que abre o visualizador); o conteúdo carrega quando a imagem chega perto da janela
function montarFiguraDoAnexo(ficha, texto) {
	const botao = document.createElement("button");							// Botão em volta da imagem
	botao.type = "button";													// Não envia formulário
	botao.className = "anexo anexo-figura";									// O CSS desenha
	botao.dataset.anexoId = ficha.id;										// Id do arquivo
	botao.dataset.anexoNome = ficha.nome;									// Nome do arquivo (para os avisos)
	botao.setAttribute("aria-label", "Abrir imagem: " + (texto || ficha.nome));	// Nome do botão para os leitores de tela
	const imagem = document.createElement("img");							// A imagem
	imagem.className = "anexo-imagem";										// O CSS desenha
	imagem.alt = texto || ficha.nome;										// Descrição (o texto entre os colchetes)
	imagem.decoding = "async";												// Decodifica sem travar a página
	if (ficha.largura > 0 && ficha.altura > 0) {							// Tamanho conhecido: reserva o espaço antes de carregar (a página não pula)
		const proporcao = ficha.largura / ficha.altura;						// Largura dividida pela altura
		imagem.style.aspectRatio = ficha.largura + " / " + ficha.altura;	// Proporção da imagem
		imagem.style.width = "min(100%, " + ficha.largura + "px, calc(70vh * " + proporcao.toFixed(4) + "))";	// Nunca mais larga que o cartão, que o tamanho original, nem tão alta que passe de 70% da janela
	}
	botao.appendChild(imagem);												// Coloca a imagem no botão
	if (texto && texto !== ficha.nome) {									// Texto diferente do nome do arquivo: vira legenda
		const legenda = document.createElement("span");						// Legenda
		legenda.className = "anexo-legenda";								// O CSS desenha
		legenda.textContent = texto;										// Texto (textContent: texto seguro)
		botao.appendChild(legenda);											// Coloca a legenda
	}
	const observador = observadorDaLeitura();								// Observador das imagens (ou null)
	if (observador) observador.observe(imagem);								// Carrega quando chegar perto da janela
	else carregarImagemDoAnexo(imagem);										// Sem observador: carrega já
	return botao;															// Pronto
}

// Função que monta o cartão de um arquivo anexado (PDF, ou imagem escrita como link): ícone, nome, formato e tamanho; abre o visualizador
function montarCartaoDoAnexo(ficha, texto) {
	const botao = document.createElement("button");							// O cartão é um botão
	botao.type = "button";													// Não envia formulário
	botao.className = "anexo anexo-cartao";									// O CSS desenha
	botao.dataset.anexoId = ficha.id;										// Id do arquivo
	botao.dataset.anexoNome = ficha.nome;									// Nome do arquivo (para os avisos)
	const icone = document.createElement("span");							// Etiqueta do formato
	icone.className = "anexo-cartao-icone";									// O CSS desenha
	icone.setAttribute("aria-hidden", "true");								// Enfeite: os leitores de tela leem o nome do botão
	icone.textContent = extensaoDoTipo(ficha.tipo).toUpperCase();			// "PDF", "JPG"...
	const textos = document.createElement("span");							// Nome e detalhes
	textos.className = "anexo-cartao-textos";								// O CSS empilha os dois
	const nome = document.createElement("span");							// Nome
	nome.className = "anexo-cartao-nome";									// O CSS corta nomes compridos
	nome.textContent = texto || ficha.nome;									// O texto entre os colchetes (ou o nome do arquivo)
	const detalhes = document.createElement("span");						// Formato e tamanho
	detalhes.className = "anexo-cartao-info";								// O CSS deixa discreto
	detalhes.textContent = descricaoDoTipo(ficha.tipo) + " · " + formatarTamanho(ficha.tamanho);	// "PDF · 1,2 MB"
	textos.append(nome, detalhes);											// Junta os dois
	botao.append(icone, textos);											// Monta o cartão
	return botao;															// Pronto
}

// Função que monta o aviso de um anexo cujo arquivo foi apagado
function montarAnexoFaltando(texto) {
	const aviso = document.createElement("span");							// Aviso
	aviso.className = "anexo-faltando";										// O CSS desenha
	aviso.textContent = "Arquivo apagado" + (texto ? ": " + texto : "");	// Texto (textContent: texto seguro)
	return aviso;															// Pronto
}

// Função que troca as marcas de anexo da anotação formatada (deixadas pelo markdown.js) pelas imagens e cartões dos arquivos
function prepararAnexosNaLeitura(raiz) {
	liberarAnexosDaLeitura();												// Solta as imagens da formatação anterior
	const marcas = raiz.querySelectorAll(".anexo-marca");					// Marcas de anexo
	if (marcas.length === 0) return;										// Nenhuma: nada a fazer
	const fichas = new Map(carregar().arquivos.map(function (a) { return [a.id, a]; }));	// Fichas dos arquivos, achadas pelo id (função do dados.js)
	marcas.forEach(function (marca) {										// Para cada marca
		const ficha = fichas.get(marca.dataset.anexo);						// A ficha do arquivo (ou undefined, se foi apagado)
		const texto = marca.textContent;									// Texto entre os colchetes
		let elemento;														// O que entra no lugar da marca
		if (!ficha) elemento = montarAnexoFaltando(texto);					// Arquivo apagado
		else if (marca.dataset.imagem === "1" && ehImagem(ficha.tipo)) elemento = montarFiguraDoAnexo(ficha, texto);	// Imagem
		else elemento = montarCartaoDoAnexo(ficha, texto);					// PDF (ou imagem escrita como link)
		marca.replaceWith(elemento);										// Troca
	});
}

/* ---------- Visualizador ---------- */
// Função que esvazia o visualizador e solta o arquivo que estava aberto
function limparVisualizador() {
	corpoDoVisualizador.replaceChildren();									// Esvazia o meio
	if (enderecoNoVisualizador) URL.revokeObjectURL(enderecoNoVisualizador);	// Libera o endereço temporário
	enderecoNoVisualizador = null;											// Sem endereço
	arquivoParaCompartilhar = null;											// Nada a compartilhar
	arquivoNoVisualizador = null;											// Nenhum arquivo aberto
	linkAbrirArquivo.hidden = true;											// Esconde "Abrir"
	linkBaixarArquivo.hidden = true;										// Esconde "Baixar"
	botaoCompartilharArquivo.hidden = true;									// Esconde "Compartilhar"
	linkAbrirArquivo.removeAttribute("href");								// Sem destino
	linkBaixarArquivo.removeAttribute("href");								// Sem destino
}

// Função que escreve uma mensagem no meio do visualizador
function mensagemNoVisualizador(texto) {
	const paragrafo = document.createElement("p");							// Parágrafo
	paragrafo.className = "visualizador-mensagem";							// O CSS centraliza
	paragrafo.textContent = texto;											// Texto (textContent: texto seguro)
	corpoDoVisualizador.replaceChildren(paragrafo);							// Mostra
}

// Função que abre um arquivo no visualizador de tela cheia: imagem, PDF (no computador) ou um aviso com os botões "Abrir" e "Compartilhar" (no celular)
async function abrirVisualizador(id) {
	const ficha = carregar().arquivos.find(function (a) { return a.id === id; });	// A ficha (função do dados.js)
	if (!ficha) {															// Apagado (em outra aba, por exemplo)
		anexosAcoes.avisar("Este arquivo foi apagado.", true);				// Avisa
		return;																// Para aqui
	}
	limparVisualizador();													// Solta o que estava aberto antes
	arquivoNoVisualizador = id;												// Guarda qual está aberto
	nomeNoVisualizador.textContent = ficha.nome;							// Nome (textContent: texto seguro)
	const partes = [descricaoDoTipo(ficha.tipo), formatarTamanho(ficha.tamanho)];	// Formato e tamanho
	if (ficha.largura && ficha.altura) partes.push(ficha.largura + " × " + ficha.altura + " px");	// Imagens: as medidas
	infoNoVisualizador.textContent = partes.join(" · ");					// Linha de detalhes
	mensagemNoVisualizador("Abrindo…");										// Enquanto lê
	if (!visualizador.open) visualizador.showModal();						// Abre a janela
	let blob = null;														// Conteúdo
	// O armazenamento pode estar indisponível
	try {
		blob = await lerConteudo(id);										// Lê (função do arquivos.js)
	} catch (erro) {
		blob = null;														// Trata como ausente
	}
	if (!visualizador.open || arquivoNoVisualizador !== id) return;			// Fechado (ou trocado) enquanto lia: nada a fazer
	if (!blob) {															// O conteúdo não está neste aparelho
		mensagemNoVisualizador("Este arquivo não está neste aparelho. Importe um backup completo que o tenha para trazê-lo.");	// Avisa
		return;																// Para aqui
	}
	enderecoNoVisualizador = URL.createObjectURL(blob);						// Endereço temporário do conteúdo
	linkAbrirArquivo.href = enderecoNoVisualizador;							// "Abrir": aba nova com o arquivo
	linkBaixarArquivo.href = enderecoNoVisualizador;						// "Baixar": o mesmo arquivo...
	linkBaixarArquivo.download = ficha.nome;								// ...salvo com o nome dele
	linkAbrirArquivo.hidden = false;										// Mostra "Abrir"
	linkBaixarArquivo.hidden = false;										// Mostra "Baixar"
	// Alguns navegadores não criam File
	try {
		const arquivo = new File([blob], ficha.nome, { type: ficha.tipo });	// O arquivo, com nome, para compartilhar
		if (navigator.canShare && navigator.canShare({ files: [arquivo] })) {	// O aparelho sabe compartilhar arquivos (celular, em geral)
			arquivoParaCompartilhar = arquivo;								// Guarda
			botaoCompartilharArquivo.hidden = false;						// Mostra "Compartilhar"
		}
	} catch (erro) {
		// Sem "Compartilhar": os outros botões continuam
	}
	if (ehImagem(ficha.tipo)) {												// Imagem: mostra inteira, cabendo na tela
		const imagem = document.createElement("img");						// A imagem
		imagem.className = "visualizador-imagem";							// O CSS faz caber na tela
		imagem.alt = ficha.nome;											// Descrição
		imagem.src = enderecoNoVisualizador;								// Conteúdo
		corpoDoVisualizador.replaceChildren(imagem);						// Mostra
	} else if (PDF_DENTRO_DA_PAGINA) {										// PDF num navegador que mostra PDF na página (computador)
		const quadro = document.createElement("iframe");					// Quadro com o leitor de PDF do próprio navegador
		quadro.className = "visualizador-pdf";								// O CSS faz ocupar a tela
		quadro.title = ficha.nome;											// Nome do quadro para os leitores de tela
		quadro.src = enderecoNoVisualizador;								// Conteúdo
		corpoDoVisualizador.replaceChildren(quadro);						// Mostra
	} else {																// PDF no celular: o navegador não mostra dentro da página
		mensagemNoVisualizador(arquivoParaCompartilhar ? "Este aparelho não mostra PDF dentro da página. Use Abrir para ver no leitor de PDF, ou Compartilhar para mandar a outro app." : "Este navegador não mostra PDF dentro da página. Use Abrir ou Baixar.");	// Explica
	}
}

// Botão "Compartilhar": abre o menu de compartilhar do sistema (salvar em Arquivos, mandar para outro app...)
botaoCompartilharArquivo.addEventListener("click", function () {			// Evento de clique
	if (!arquivoParaCompartilhar) return;									// Nada a compartilhar
	navigator.share({ files: [arquivoParaCompartilhar], title: arquivoParaCompartilhar.name }).catch(function (erro) {	// Abre o menu do sistema
		if (erro && erro.name !== "AbortError") anexosAcoes.avisar("Não foi possível compartilhar este arquivo.", true);	// Desistir não é problema; outro erro, sim
	});
});

// Botão "Fechar": fecha o visualizador (o Esc também fecha)
botaoFecharVisualizador.addEventListener("click", function () {				// Evento de clique
	visualizador.close();													// Fecha
});

// Quando o visualizador fecha (por qualquer motivo): solta o arquivo
// O aviso de "fechou" chega um pouco depois; se nesse meio-tempo outro arquivo já foi aberto, não mexe nele
visualizador.addEventListener("close", function () {						// Evento de fechar
	if (!visualizador.open) limparVisualizador();							// Só limpa se continua fechado
});

/* ---------- Início ---------- */
// Função que liga os anexos à página: "planetaId" é o planeta aberto e "opcoes" traz { campoTexto, leitura, cartao, pedidoParaOTexto(), aoAnexar(fichas, pedido), avisar(texto, aviso) }
// pedidoParaOTexto devolve o pedido dos arquivos colados ou arrastados: { pastaId, inserir: true, itemId }
function iniciarAnexos(planetaId, opcoes) {
	anexosPlanetaId = planetaId;											// Planeta da página
	anexosAcoes = opcoes;													// Funções do anotacao.js
	seletorDeArquivos.accept = ARQ_ACEITOS;									// O que o seletor oferece (função do arquivos.js)

	// Clique numa imagem ou num cartão de arquivo da anotação formatada: abre o visualizador
	opcoes.leitura.addEventListener("click", function (evento) {			// Evento de clique
		const anexo = evento.target.closest(".anexo[data-anexo-id]");		// O anexo clicado (ou null)
		if (anexo) abrirVisualizador(anexo.dataset.anexoId);				// Abre
	});

	// Colar uma imagem no texto (um print, por exemplo): anexa e põe a referência onde está o cursor
	opcoes.campoTexto.addEventListener("paste", function (evento) {			// Evento de colar
		const dados = evento.clipboardData;									// O que foi colado
		if (!dados || dados.files.length === 0) return;						// Sem arquivos: colar normal
		if (dados.getData("text/plain") !== "") return;						// Veio texto junto (de um editor de texto, por exemplo): cola o texto, como sempre
		evento.preventDefault();											// Não cola nada no campo
		anexarLista(Array.from(dados.files), opcoes.pedidoParaOTexto());	// Anexa e põe a referência no texto
	});

	// Arrastar arquivos para cima do cartão: o cartão se destaca e, ao soltar, os arquivos são anexados
	opcoes.cartao.addEventListener("dragover", function (evento) {			// Evento de arrastar por cima
		if (!trazArquivos(evento)) return;									// Não são arquivos: o navegador cuida
		evento.preventDefault();											// Permite soltar aqui
		evento.dataTransfer.dropEffect = "copy";							// Cursor de "copiar"
		opcoes.cartao.classList.add("soltando");							// O CSS destaca o cartão
	});
	opcoes.cartao.addEventListener("dragleave", function (evento) {			// Evento de sair de cima
		if (!opcoes.cartao.contains(evento.relatedTarget)) opcoes.cartao.classList.remove("soltando");	// Saiu do cartão de verdade (não só passou para um elemento de dentro)
	});
	opcoes.cartao.addEventListener("drop", function (evento) {				// Evento de soltar
		opcoes.cartao.classList.remove("soltando");							// Tira o destaque
		if (!trazArquivos(evento)) return;									// Não são arquivos: o navegador cuida
		evento.preventDefault();											// Impede o navegador de abrir o arquivo no lugar da página
		anexarLista(Array.from(evento.dataTransfer.files), opcoes.pedidoParaOTexto());	// Anexa e põe a referência no texto
	});

	// Arquivo solto fora do cartão: só impede o navegador de sair da página para abrir o arquivo (o que estava sendo escrito se perderia)
	window.addEventListener("dragover", function (evento) { if (trazArquivos(evento)) evento.preventDefault(); });	// Evento de arrastar
	window.addEventListener("drop", function (evento) { if (trazArquivos(evento)) evento.preventDefault(); });	// Evento de soltar

	fazerFaxinaDosArquivos();												// Apaga o conteúdo que ficou sem ficha (função do arquivos.js; não espera)
}
