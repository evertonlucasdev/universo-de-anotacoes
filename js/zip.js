/* Arquivo .zip do backup completo, sem biblioteca: monta um .zip sem compressão (o formato "store") com o JSON e o conteúdo dos arquivos, e lê um .zip de volta
   Imagens e PDFs já vêm comprimidos, então comprimir de novo quase não diminuiria nada; ao ler, um .zip comprimido por outro programa também é aceito, se o navegador souber descomprimir */

/* ---------- Constantes ---------- */
const ZIP_ASSINATURA_LOCAL = 0x04034b50;								// Começo do cabeçalho de cada arquivo dentro do .zip
const ZIP_ASSINATURA_CENTRAL = 0x02014b50;								// Começo de cada registro do índice (o "diretório central", no fim do .zip)
const ZIP_ASSINATURA_FIM = 0x06054b50;									// Começo do registro final (diz onde está o índice)
const ZIP_NOME_EM_UTF8 = 0x0800;										// Marca que diz que os nomes estão em UTF-8 (acentos)
const ZIP_LIMITE = 0xFFFFFFFF;											// Maior tamanho que um .zip simples consegue anotar (4 GB)
const ZIP_TABELA_CRC = (function () {									// Tabela do CRC-32 (a "soma de conferência" de cada arquivo), calculada uma vez
	const tabela = new Uint32Array(256);								// Um valor para cada byte possível
	for (let n = 0; n < 256; n++) {										// Para cada byte
		let c = n;														// Valor de partida
		for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;	// Passa pelos 8 bits
		tabela[n] = c >>> 0;											// Guarda
	}
	return tabela;														// Tabela pronta
})();

/* ---------- Ajudantes ---------- */
// Função que calcula o CRC-32 dos bytes (o mesmo número que qualquer programa de .zip calcula; serve para conferir se o arquivo chegou inteiro)
function zipCrc32(bytes) {
	let crc = 0xFFFFFFFF;												// Valor inicial
	for (let i = 0; i < bytes.length; i++) crc = ZIP_TABELA_CRC[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);	// Mistura cada byte
	return (crc ^ 0xFFFFFFFF) >>> 0;									// Valor final (sem sinal)
}

// Função que escreve uma data no formato antigo do .zip (o do MS-DOS): { hora, dia }
function zipDataDos(data) {
	const ano = Math.max(1980, data.getFullYear());						// O formato começa em 1980
	return {
		hora: (data.getHours() << 11) | (data.getMinutes() << 5) | Math.floor(data.getSeconds() / 2),	// Hora, minuto e segundos de 2 em 2
		dia: ((ano - 1980) << 9) | ((data.getMonth() + 1) << 5) | data.getDate()	// Ano, mês e dia
	};
}

/* ---------- Montar ---------- */
// Função que monta um .zip a partir de uma lista de { nome, conteudo } (conteudo é um Blob); "aoAvancar" (opcional) é chamada a cada arquivo com (feitos, total)
// Os arquivos são lidos um por vez (só para calcular o CRC) e entram no .zip como Blob: assim o celular não precisa ter o backup inteiro na memória
async function montarZip(entradas, aoAvancar) {
	if (entradas.length > 0xFFFF) throw new Error("Arquivos demais para um .zip (o máximo é 65.535).");	// Limite do formato simples
	const codificador = new TextEncoder();								// Transforma os nomes em bytes UTF-8
	const quando = zipDataDos(new Date());								// Data e hora de agora, no formato do .zip
	const partes = [];													// Pedaços do .zip, em ordem: cabeçalho, nome e conteúdo de cada arquivo
	const indice = [];													// Pedaços do índice do fim
	let posicao = 0;													// Onde o próximo arquivo começa dentro do .zip
	for (let i = 0; i < entradas.length; i++) {							// Para cada arquivo
		const entrada = entradas[i];									// O arquivo
		const nome = codificador.encode(entrada.nome);					// Nome em bytes
		const bytes = new Uint8Array(await entrada.conteudo.arrayBuffer());	// Lê o arquivo (um por vez) para calcular o CRC
		const crc = zipCrc32(bytes);									// Soma de conferência
		const tamanho = bytes.length;									// Tamanho em bytes
		if (posicao + 30 + nome.length + tamanho > ZIP_LIMITE) throw new Error("O backup passou de 4 GB, o limite de um .zip simples.");	// Grande demais
		const cabecalho = new DataView(new ArrayBuffer(30));			// Cabeçalho do arquivo (30 bytes)
		cabecalho.setUint32(0, ZIP_ASSINATURA_LOCAL, true);				// Assinatura
		cabecalho.setUint16(4, 20, true);								// Versão do formato necessária para ler (2.0)
		cabecalho.setUint16(6, ZIP_NOME_EM_UTF8, true);					// Nome em UTF-8
		cabecalho.setUint16(8, 0, true);								// Sem compressão
		cabecalho.setUint16(10, quando.hora, true);						// Hora
		cabecalho.setUint16(12, quando.dia, true);						// Dia
		cabecalho.setUint32(14, crc, true);								// CRC-32
		cabecalho.setUint32(18, tamanho, true);							// Tamanho guardado
		cabecalho.setUint32(22, tamanho, true);							// Tamanho original (o mesmo: sem compressão)
		cabecalho.setUint16(26, nome.length, true);						// Tamanho do nome
		cabecalho.setUint16(28, 0, true);								// Sem campos extras
		partes.push(cabecalho.buffer, nome, entrada.conteudo);			// Cabeçalho, nome e o conteúdo (o Blob, não os bytes lidos)
		const registro = new DataView(new ArrayBuffer(46));				// Registro do índice (46 bytes)
		registro.setUint32(0, ZIP_ASSINATURA_CENTRAL, true);			// Assinatura
		registro.setUint16(4, 20, true);								// Versão do programa que fez o .zip
		registro.setUint16(6, 20, true);								// Versão necessária para ler
		registro.setUint16(8, ZIP_NOME_EM_UTF8, true);					// Nome em UTF-8
		registro.setUint16(10, 0, true);								// Sem compressão
		registro.setUint16(12, quando.hora, true);						// Hora
		registro.setUint16(14, quando.dia, true);						// Dia
		registro.setUint32(16, crc, true);								// CRC-32
		registro.setUint32(20, tamanho, true);							// Tamanho guardado
		registro.setUint32(24, tamanho, true);							// Tamanho original
		registro.setUint16(28, nome.length, true);						// Tamanho do nome
		registro.setUint32(42, posicao, true);							// Onde o cabeçalho do arquivo começa (os outros campos ficam em zero)
		indice.push(registro.buffer, nome);								// Registro e nome
		posicao += 30 + nome.length + tamanho;							// O próximo arquivo começa depois deste
		if (aoAvancar) aoAvancar(i + 1, entradas.length);				// Avisa o progresso
	}
	const tamanhoDoIndice = indice.reduce(function (soma, parte) { return soma + parte.byteLength; }, 0);	// Tamanho do índice
	if (posicao + tamanhoDoIndice + 22 > ZIP_LIMITE) throw new Error("O backup passou de 4 GB, o limite de um .zip simples.");	// Grande demais
	const fim = new DataView(new ArrayBuffer(22));						// Registro final (22 bytes)
	fim.setUint32(0, ZIP_ASSINATURA_FIM, true);							// Assinatura
	fim.setUint16(8, entradas.length, true);							// Quantos arquivos neste disco
	fim.setUint16(10, entradas.length, true);							// Quantos arquivos no total
	fim.setUint32(12, tamanhoDoIndice, true);							// Tamanho do índice
	fim.setUint32(16, posicao, true);									// Onde o índice começa
	return new Blob(partes.concat(indice, [fim.buffer]), { type: "application/zip" });	// O .zip inteiro (o navegador junta os pedaços sem copiar tudo para a memória)
}

/* ---------- Ler ---------- */
// Função que lê o índice de um .zip (um File ou Blob) e devolve um Map de nome → { metodo, crc, comprimido, tamanho, posicao }; lança erro se o .zip estiver danificado
async function lerIndiceDoZip(arquivo) {
	const danificado = "O arquivo .zip está danificado ou incompleto.";	// Mensagem de erro
	const tamanhoDoFim = Math.min(arquivo.size, 22 + 0xFFFF);			// O registro final fica nos últimos bytes (com um comentário de até 64 KB)
	const fim = new DataView(await arquivo.slice(arquivo.size - tamanhoDoFim).arrayBuffer());	// Últimos bytes
	let p = -1;															// Onde está o registro final
	for (let i = fim.byteLength - 22; i >= 0; i--) {					// Procura de trás para frente
		if (fim.getUint32(i, true) === ZIP_ASSINATURA_FIM) {			// Achou a assinatura
			p = i;														// Guarda
			break;														// Para de procurar
		}
	}
	if (p < 0) throw new Error(danificado);								// Sem registro final
	const quantos = fim.getUint16(p + 10, true);						// Quantos arquivos
	const tamanhoDoIndice = fim.getUint32(p + 12, true);				// Tamanho do índice
	const inicioDoIndice = fim.getUint32(p + 16, true);					// Onde o índice começa
	if (inicioDoIndice + tamanhoDoIndice > arquivo.size) throw new Error(danificado);	// Índice fora do arquivo
	const indice = new DataView(await arquivo.slice(inicioDoIndice, inicioDoIndice + tamanhoDoIndice).arrayBuffer());	// O índice
	const decodificador = new TextDecoder();							// Transforma os nomes de volta em texto
	const entradas = new Map();											// Resultado
	let q = 0;															// Posição dentro do índice
	for (let n = 0; n < quantos; n++) {									// Para cada registro
		if (q + 46 > indice.byteLength || indice.getUint32(q, true) !== ZIP_ASSINATURA_CENTRAL) throw new Error(danificado);	// Registro quebrado
		const tamanhoDoNome = indice.getUint16(q + 28, true);			// Tamanho do nome
		const tamanhoDoExtra = indice.getUint16(q + 30, true);			// Tamanho dos campos extras
		const tamanhoDoComentario = indice.getUint16(q + 32, true);		// Tamanho do comentário
		if (q + 46 + tamanhoDoNome > indice.byteLength) throw new Error(danificado);	// Nome fora do índice
		const nome = decodificador.decode(new Uint8Array(indice.buffer, q + 46, tamanhoDoNome));	// Nome do arquivo
		entradas.set(nome, {											// Dados do arquivo
			metodo: indice.getUint16(q + 10, true),						// 0: sem compressão; 8: comprimido (deflate)
			crc: indice.getUint32(q + 16, true),						// CRC-32
			comprimido: indice.getUint32(q + 20, true),					// Tamanho guardado
			tamanho: indice.getUint32(q + 24, true),					// Tamanho original
			posicao: indice.getUint32(q + 42, true)						// Onde o cabeçalho do arquivo começa
		});
		q += 46 + tamanhoDoNome + tamanhoDoExtra + tamanhoDoComentario;	// Próximo registro
	}
	return entradas;													// Índice pronto
}

// Função que lê um arquivo de dentro do .zip e devolve os bytes (Uint8Array); confere o tamanho e o CRC; "tamanhoMaximo" protege de arquivos enormes
async function lerDoZip(arquivo, entrada, tamanhoMaximo) {
	const danificado = "Um arquivo dentro do .zip está danificado.";		// Mensagem de erro
	if (entrada.tamanho > tamanhoMaximo) throw new Error("Um arquivo dentro do .zip é grande demais.");	// Grande demais: nem lê
	const cabecalho = new DataView(await arquivo.slice(entrada.posicao, entrada.posicao + 30).arrayBuffer());	// Cabeçalho do arquivo
	if (cabecalho.byteLength < 30 || cabecalho.getUint32(0, true) !== ZIP_ASSINATURA_LOCAL) throw new Error(danificado);	// Cabeçalho quebrado
	const inicio = entrada.posicao + 30 + cabecalho.getUint16(26, true) + cabecalho.getUint16(28, true);	// Os bytes começam depois do nome e dos extras
	const pedaco = arquivo.slice(inicio, inicio + entrada.comprimido);	// Os bytes guardados
	let bytes;															// Os bytes do arquivo
	if (entrada.metodo === 0) {											// Sem compressão
		bytes = new Uint8Array(await pedaco.arrayBuffer());				// Lê direto
	} else if (entrada.metodo === 8 && typeof DecompressionStream === "function") {	// Comprimido, e o navegador sabe descomprimir
		const leitor = pedaco.stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();	// Descompressor
		const pedacos = [];												// Pedaços descomprimidos
		let total = 0;													// Bytes descomprimidos até agora
		while (true) {													// Lê até o fim
			const lido = await leitor.read();							// Próximo pedaço
			if (lido.done) break;										// Acabou
			total += lido.value.length;									// Conta
			if (total > entrada.tamanho) {								// Passou do tamanho anunciado: arquivo adulterado
				leitor.cancel();										// Para de ler
				throw new Error(danificado);							// Avisa
			}
			pedacos.push(lido.value);									// Guarda o pedaço
		}
		bytes = new Uint8Array(total);									// Junta os pedaços
		let p = 0;														// Posição de escrita
		pedacos.forEach(function (parte) { bytes.set(parte, p); p += parte.length; });	// Copia cada pedaço
	} else {
		throw new Error("O .zip usa uma compressão que este navegador não abre.");	// Outro método
	}
	if (bytes.length !== entrada.tamanho || zipCrc32(bytes) !== entrada.crc) throw new Error(danificado);	// Chegou diferente do que foi guardado
	return bytes;														// Bytes conferidos
}
