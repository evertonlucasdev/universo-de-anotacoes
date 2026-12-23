/* Aviso "Anotação apagada · Desfazer": aparece no pé da tela depois de apagar uma anotação, uma nota, uma pasta ou um arquivo e fica até a pessoa tocar em Desfazer, fechar ou mudar de tela (não some sozinho)
   A cópia do que foi apagado fica no sessionStorage: ela passa de uma página para a outra (apagar a anotação leva ao sistema), vale só nesta aba e some quando a aba fecha
   Usa dados.js; o conteúdo dos arquivos apagados só vai embora quando o aviso fecha (com o arquivos.js, se a página o carrega; senão, na próxima faxina dele) */

/* ---------- Elementos e constantes ---------- */
const CHAVE_DESFAZER = "anotaverso-desfazer";							// Nome da gaveta no sessionStorage
const lugarDoDesfazer = document.querySelector("#desfazer");			// Faixa do aviso (vazia quando não há nada a desfazer)
const falaDoDesfazer = document.querySelector("#desfazer-fala");		// Frase só para os leitores de tela, lida quando muda
const caixaDoDesfazer = document.querySelector("#desfazer-caixa");		// O aviso em si
const textoDoDesfazer = document.querySelector("#desfazer-texto");		// "Anotação apagada"
const botaoDesfazer = document.querySelector("#botao-desfazer");		// Botão "Desfazer"
const botaoFecharDesfazer = document.querySelector("#fechar-desfazer");	// Botão "×"
const NOMES_DO_DESFAZER = { planeta: "Anotação", nota: "Nota", pasta: "Pasta", arquivo: "Arquivo" };	// Como cada tipo se chama nos avisos

/* ---------- Estado ---------- */
let faixaDoDesfazer = 0;												// Quantos pixels do pé da janela o aviso ocupa (0: fechado, ou dentro do painel ou da barra lateral)
let acoesDoDesfazer = { desfeito: function () {}, fechado: function () {} };	// Funções da página: desfeito(pacote) mostra o que voltou; fechado() acerta a tela depois do "×"
let falaPendente = null;												// Temporizador da frase dos leitores de tela

/* ---------- Cópia guardada ---------- */
// Função que lê o que ainda dá para desfazer: { tipo, id, lugar, aberto, copia, arquivos } ou null
function lerApagado() {
	// O sessionStorage pode estar bloqueado ou o texto pode estar quebrado
	try {
		const pacote = JSON.parse(sessionStorage.getItem(CHAVE_DESFAZER));	// O que foi guardado (ou null)
		return pacote && Array.isArray(pacote.copia) && Array.isArray(pacote.arquivos) ? pacote : null;	// Só vale se estiver inteiro
	} catch (erro) {
		return null;													// Nada a desfazer
	}
}

// Função que apaga um item guardando antes uma cópia, para dar para desfazer
// "lugar" é a tela onde o aviso aparece ("sistema:id" ou "anotacao:id") e "aberto", o id do que está aberto na página (se ele for embora junto, volta a abrir ao desfazer)
// Devolve false, sem apagar nada, se não deu para guardar a cópia (quem chama pergunta antes de apagar); lança erro se o localStorage recusar a gravação
function apagarComDesfazer(tipo, id, lugar, aberto) {
	const copia = copiarAntesDeApagar(tipo, id);						// Tudo o que vai embora (função do dados.js)
	const arquivos = copia.filter(function (c) { return c.lista === "arquivos"; }).map(function (c) { return c.item.id; });	// Arquivos que vão junto (o conteúdo deles espera)
	const abertoVai = copia.some(function (c) { return c.item.id === aberto; });	// O que está aberto vai embora junto?
	const pacote = { tipo: tipo, id: id, lugar: lugar, aberto: abertoVai ? aberto : null, copia: copia, arquivos: arquivos };	// O que guardar
	const anterior = lerApagado();										// O que dava para desfazer até agora (só o último fica)
	// O armazenamento pode estar cheio ou bloqueado: sem a cópia, nada é apagado
	try {
		sessionStorage.setItem(CHAVE_DESFAZER, JSON.stringify(pacote));	// Guarda a cópia (se não couber, a anterior continua lá)
		porArquivosEmEspera(arquivos);									// Nenhuma aba apaga o conteúdo deles por enquanto (função do dados.js)
	} catch (erro) {
		devolverPacoteAnterior(anterior);								// O que dava para desfazer continua dando
		return false;													// Não apagou
	}
	// O localStorage pode recusar a gravação
	try {
		apagarItem(tipo, id);											// Apaga (função do dados.js)
	} catch (erro) {
		tirarArquivosDaEspera(arquivos);								// Os arquivos continuam com ficha: não precisam esperar
		devolverPacoteAnterior(anterior);								// O que dava para desfazer continua dando
		throw erro;														// Quem chama avisa
	}
	if (anterior) largarArquivos(anterior.arquivos);					// O apagado de antes foi embora de vez
	return true;														// Apagou
}

// Função que volta a guardar o pacote de antes (ou deixa a gaveta vazia, se não havia)
function devolverPacoteAnterior(anterior) {
	// O sessionStorage pode estar bloqueado
	try {
		if (anterior) sessionStorage.setItem(CHAVE_DESFAZER, JSON.stringify(anterior));	// O de antes
		else sessionStorage.removeItem(CHAVE_DESFAZER);					// Nenhum
	} catch (erro) {
		// Nada a fazer
	}
}

// Função que solta os arquivos de um item que foi embora de vez: o conteúdo deles pode ser apagado
function largarArquivos(ids) {
	tirarArquivosDaEspera(ids);											// Já não esperam (função do dados.js)
	if (typeof apagarConteudo !== "function") return;					// Página sem o arquivos.js: a faxina dele apaga depois
	ids.forEach(function (id) {											// Para cada arquivo
		if (!conteudoEmUso(id)) apagarConteudo(id).catch(function () {});	// Apaga o conteúdo, se a ficha não voltou de outro jeito (se falhar, a faxina apaga depois)
	});
}

/* ---------- Aviso ---------- */
// Função que mede quanto do pé da janela o aviso ocupa e passa a medida ao CSS, que afasta o conteúdo dele (o aviso nunca cobre o fim da lista, do texto nem do mapa)
function medirDesfazer() {
	const solto = !caixaDoDesfazer.hidden && lugarDoDesfazer.classList.contains("desfazer-solto");	// À mostra e preso ao pé da janela?
	faixaDoDesfazer = solto ? lugarDoDesfazer.offsetHeight : 0;			// Altura com as margens (dentro do painel ou da barra lateral ele já tem o próprio espaço)
	document.documentElement.style.setProperty("--faixa-desfazer", faixaDoDesfazer + "px");	// Variável lida pelo app.css e pelo anotacao.css
}

// Função que põe o aviso dentro de outro elemento (o painel ou a barra lateral das pastas) ou, com document.body, preso ao pé da janela
function mudarLugarDoDesfazer(dono) {
	const focado = document.activeElement;								// Quem tem o foco agora (mudar de lugar faz perder o foco)
	if (dono.lastElementChild !== lugarDoDesfazer) dono.appendChild(lugarDoDesfazer);	// Muda de lugar, sempre no fim
	lugarDoDesfazer.classList.toggle("desfazer-solto", dono === document.body);	// Preso ao pé da janela só fora do painel e da barra lateral
	if (lugarDoDesfazer.contains(focado)) focado.focus({ preventScroll: true });	// Devolve o foco ao botão
	medirDesfazer();													// O espaço ocupado mudou
}

// Função que faz os leitores de tela lerem uma frase; ela entra um instante depois, porque as mudanças feitas enquanto a página abre não são lidas
function falarDoDesfazer(frase) {
	clearTimeout(falaPendente);											// Vale só a última frase
	falaDoDesfazer.textContent = "";									// Esvazia, para uma frase igual à de antes ser lida de novo
	if (frase !== "") falaPendente = setTimeout(function () { falaDoDesfazer.textContent = frase; }, 300);	// Escreve logo depois
}

// Função que mostra o aviso de um pacote
function mostrarDesfazer(pacote) {
	const palavra = NOMES_DO_DESFAZER[pacote.tipo];						// "Anotação", "Nota", "Pasta" ou "Arquivo"
	const dentro = pacote.copia.length - 1;								// Quantos itens foram junto
	const frase = palavra + (pacote.tipo === "arquivo" ? " apagado" : " apagada") + (dentro > 0 ? " com " + dentro + (dentro === 1 ? " item" : " itens") : "");	// "Pasta apagada com 3 itens" (arquivo é palavra masculina)
	textoDoDesfazer.textContent = frase;								// Texto do aviso
	botaoDesfazer.hidden = false;										// Dá para desfazer
	caixaDoDesfazer.hidden = false;										// À mostra
	falarDoDesfazer(frase + ". O botão Desfazer traz de volta.");		// Para quem não vê o aviso
	medirDesfazer();													// O conteúdo se afasta dele
}

// Função que tira o aviso da tela (sem mexer na cópia guardada)
function esconderDesfazer() {
	caixaDoDesfazer.hidden = true;										// Escondido
	falarDoDesfazer("");												// Nada mais a ler
	medirDesfazer();													// O conteúdo volta a ocupar o espaço
}

// Função que desiste de desfazer: o que foi apagado vai embora de vez e o aviso some
function esquecerApagado() {
	const pacote = lerApagado();										// O que ainda dava para desfazer
	devolverPacoteAnterior(null);										// Joga a cópia fora
	if (pacote) largarArquivos(pacote.arquivos);						// O conteúdo dos arquivos também pode ir
	if (!caixaDoDesfazer.hidden) esconderDesfazer();					// Tira o aviso da tela
}

// Função chamada quando uma tela aparece ("sistema:id", "anotacao:id"...): mostra o aviso, se o que foi apagado era dela; em qualquer outra tela, desiste de desfazer
function acertarDesfazer(lugar) {
	const pacote = lerApagado();										// O que ainda dá para desfazer
	if (pacote && pacote.lugar === lugar) mostrarDesfazer(pacote);		// É desta tela: mostra
	else esquecerApagado();												// A pessoa mudou de tela
}

// Função que diz quais funções da página são chamadas depois de desfazer e depois de fechar o aviso
function ligarDesfazer(acoes) {
	acoesDoDesfazer = acoes;											// Guarda
}

/* ---------- Toques ---------- */
// Botão "Desfazer": devolve o que foi apagado, no lugar onde estava
botaoDesfazer.addEventListener("click", function () {					// Evento de clique
	const pacote = lerApagado();										// O que devolver
	if (!pacote) {														// Já não dá (a aba voltou de outra tela)
		esconderDesfazer();												// Só tira o aviso
		return;															// Nada mais a fazer
	}
	let voltou = false;													// Deu para devolver?
	// O localStorage pode recusar a gravação
	try {
		voltou = devolverApagado(pacote.copia);							// Devolve aos dados (função do dados.js)
	} catch (erro) {
		textoDoDesfazer.textContent = "Não foi possível desfazer: o armazenamento está cheio ou bloqueado";	// Avisa; a cópia continua guardada, e o botão tenta de novo
		falarDoDesfazer(textoDoDesfazer.textContent);					// Também para os leitores de tela
		medirDesfazer();												// O texto é mais alto
		return;															// Fica à mostra
	}
	// O lugar onde ele ficava sumiu (em outra aba): não há o que tentar de novo
	if (!voltou) {
		textoDoDesfazer.textContent = "Não dá para desfazer: o lugar onde isso ficava foi apagado";	// Avisa
		falarDoDesfazer(textoDoDesfazer.textContent);					// Também para os leitores de tela
		botaoFecharDesfazer.focus({ preventScroll: true });				// O botão Desfazer vai sumir: o foco passa para o "×"
		botaoDesfazer.hidden = true;									// Só dá para fechar
		medirDesfazer();												// O texto é mais alto
		return;															// Fica à mostra
	}
	tirarArquivosDaEspera(pacote.arquivos);								// Os arquivos têm ficha de novo
	devolverPacoteAnterior(null);										// Nada mais a desfazer
	esconderDesfazer();													// Tira o aviso
	acoesDoDesfazer.desfeito(pacote);									// A página mostra o que voltou
	falarDoDesfazer(NOMES_DO_DESFAZER[pacote.tipo] + " de volta no lugar.");	// Para quem não vê o item voltar
});

// Botão "×": o que foi apagado vai embora de vez
botaoFecharDesfazer.addEventListener("click", function () {				// Evento de clique
	esquecerApagado();													// Desiste de desfazer
	acoesDoDesfazer.fechado();											// A página acerta a tela
});

// A janela mudou de tamanho (o celular girou, o teclado abriu): o texto do aviso pode ter mudado de altura
window.addEventListener("resize", medirDesfazer);						// Evento de tamanho
