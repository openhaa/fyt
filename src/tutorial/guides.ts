/**
 * Textos do tutorial guiado. Cada guia aparece sozinho no primeiro acesso à parte que ele explica.
 * Tela ou função nova ganha os seus passos aqui, na mesma entrega. Ao mudar o nome de um botão, procure-o aqui.
 *
 * Alvo: o `data-tour` da parte, ou "#id" para um campo com o seu rótulo. Uma lista destaca tudo junto. Sem alvo, o balão fica no meio.
 */
export type Step = {
  target?: string | string[]; title: string; text: string;
  /** Exemplo digitado por cima do campo, sem preencher nada. */
  example?: Record<string, string>;
  /** Mostra o dedo no alvo, ou em outra parte. */
  tap?: true | string;
  /** Assunto que se repete em várias telas: é explicado só na primeira em que aparecer. */
  once?: string;
  logo?: boolean;
};
/** `needs` é o alvo que precisa existir (padrão: o primeiro do guia). `onSight` espera a pessoa rolar até ele. */
export type Guide = { needs?: string; onSight?: boolean; steps: Step[] };

const save = (target: string, button: string): Step => ({ target, tap: true, once: "salvar", title: "Não esqueça de salvar", text: `Só fica guardado depois de tocar em ${button}. Sair antes disso não guarda nada.` });
const SAVE = save("salvar", "Salvar");
const PENCIL: Step = { target: "lapis", tap: true, once: "lapis", title: "Escreveu errado?", text: "O lápis abre o registro para corrigir ou excluir. Nada é apagado sem perguntar antes." };
const TAGS = (field: string): Step => ({ target: field, once: "tags", title: "Tags são etiquetas suas", text: "Escreva uma palavra e aperte Enter, ou toque em uma sugestão. Depois dá para juntar tudo o que tem a mesma tag." });
const PROFILE: Step = { target: "perfil", once: "perfil", title: "De quem são os dados", text: "Aqui fica o nome da pessoa em uso. Cada perfil tem o seu histórico, separado dos outros. Toque para trocar." };

export const guides: Record<string, Guide> = {
  // ---------- início e menu ----------
  inicio: { needs: "montar-treino", steps: [
    { logo: true, title: "Oi! Este é o fyt", text: "Treino, jejum, peso, exames e tratamento em um só lugar. Em cada tela nova, um balão como este explica para que serve cada parte." },
    { target: "montar-treino", tap: true, title: "Quer treinar hoje?", text: "Toque em Montar treino. Você diz o lugar e o tempo que tem, e o fyt monta a lista de exercícios." },
    { target: "numeros", title: "O seu dia em números", text: "Movimento, treinos, peso e jejum. Você não preenche nada aqui: os números vêm do que registrar nas outras telas." },
    { target: "lembretes", title: "O que ficou para trás", text: "Quando falta algum registro, ele aparece aqui. Toque em Abrir para ir direto à tela certa." },
    { target: "barra", title: "Trocar de tela", text: "Toque em um destes desenhos para mudar de tela. Início traz você de volta para cá." },
    { target: "menu-lateral", title: "Trocar de tela", text: "Clique em um destes nomes para mudar de tela. Início traz você de volta para cá." },
    { target: "mais", tap: true, title: "O resto fica em Mais", text: "As telas que não cabem na barra estão aqui dentro, junto com os Ajustes." },
    { target: "como-usar", tap: true, title: "Ficou em dúvida?", text: "Toque em Como usar, em qualquer tela, para ver a explicação de novo. Pode ver quantas vezes quiser." },
  ] },
  "menu-mais": { steps: [
    { target: "outras-telas", title: "As outras telas", text: "Toque em um nome para abrir. Se não usa alguma, dá para tirá-la do menu em Ajustes." },
    PROFILE,
    { target: "novo-perfil", title: "Mais alguém da família?", text: "Novo perfil cria um espaço para outra pessoa, dentro da sua conta. Os dados não se misturam." },
    { target: "aparencia", title: "Tela clara ou escura", text: "Escolha a que cansa menos a vista. Auto acompanha o seu celular." },
  ] },
  "novo-perfil-form": { steps: [
    { target: "#profile-name", example: { "#profile-name": "Maria" }, title: "Quem é a pessoa?", text: "Escreva o nome e toque em Criar perfil. Peso, altura e saúde você completa depois, em Ajustes." },
  ] },

  // ---------- treino ----------
  treino: { needs: "treino-local", steps: [
    { target: "treino-local", title: "Onde você vai treinar?", text: "Toque no lugar de hoje. Os exercícios mudam conforme o que existe em cada um." },
    { target: "treino-equipamentos", title: "O que tem lá hoje", text: "Já vem marcado o mais comum. Desmarque o que estiver em falta ou ocupado e o fyt procura outro exercício." },
    { target: "treino-tempo", title: "Quanto tempo você tem", text: "Conte do começo ao fim. Aquecimento e descanso já entram na conta." },
    { target: "treino-dor", title: "Como estão os ombros", text: "Arraste a bolinha: 0 é sem dor e 10 é a pior dor. Com dor, o treino poupa os ombros. Com dor forte, ele é bloqueado." },
    { target: "treino-medidas", example: { "#glucose": "98", "#sys": "120", "#dia": "80" }, title: "Mediu antes de treinar?", text: "Escreva os números da glicemia e da pressão. Se não mediu, pode deixar em branco." },
    { target: "treino-alerta", title: "Está passando mal?", text: "Se sentir qualquer um destes sinais, marque aqui. O fyt não libera o treino, para a sua segurança." },
    { target: "treino-criar", tap: true, title: "Ver o treino pronto", text: "Toque em Criar treino seguro. Nada começa ainda: primeiro você vê a lista." },
  ] },
  "treino-pronto": { needs: "treino-plano", steps: [
    { target: "treino-avisos", title: "Leia antes de começar", text: "Os avisos mudam conforme o que você respondeu. Se aparecer Treino bloqueado, hoje não é dia de forçar." },
    { target: "treino-plano", title: "O seu treino de hoje", text: "A ordem dos exercícios, com as séries e o descanso de cada um. Não gostou? Mude as respostas e crie outro." },
    { target: "treino-iniciar", tap: true, title: "Tudo certo? Pode começar", text: "Toque em Salvar e iniciar treino. O fyt mostra um exercício por vez e conta o descanso." },
  ] },
  "treino-exercicio": { needs: "treino-pergunta", steps: [
    { target: "treino-placar", title: "Como vai o treino", text: "A barra mostra quanto já foi. Cada série feita dá pontos, os XP. É só um incentivo." },
    { target: "treino-pergunta", tap: "treino-sim", title: "Dá para fazer este agora?", text: "Marque se há dor e toque em Sim, iniciar. Com dor 6 ou mais, o exercício fica bloqueado." },
    { target: "treino-nao", tap: true, title: "Máquina ocupada ou cansaço?", text: "Toque em Não posso agora para trocar por outro exercício ou pular este." },
    { target: "treino-como", title: "Não conhece o exercício?", text: "Aqui está o passo a passo. Abrir vídeo demonstrativo mostra o movimento em outra janela." },
    { target: "treino-fila", title: "O que ainda vem", text: "A lista de hoje. Se sair do fyt no meio, o treino continua daqui quando você voltar." },
  ] },
  "treino-serie": { needs: "treino-concluir-serie", steps: [
    { target: "treino-serie", title: "Faça uma série", text: "O número mostra em qual série você está. Junto dele, quantas repetições fazer." },
    { target: "treino-campos", example: { "#set-weight": "20", "#set-reps": "12", "#set-reps-body": "12", "#set-reps-mobility": "10", "#set-duration": "360", "#set-distance": "1000" }, title: "Anote o que você fez", text: "Escreva depois de terminar a série. É assim que o fyt mostra a sua evolução." },
    { target: "treino-esforco", title: "Foi fácil ou difícil?", text: "Arraste a bolinha: 1 é muito fácil e 10 é o máximo que você aguenta." },
    { target: "treino-concluir-serie", tap: true, title: "Terminou a série?", text: "Toque aqui. O descanso começa a contar sozinho, e o fyt avisa quando acabar." },
    { target: "treino-sintoma", tap: true, title: "Sentiu algo estranho?", text: "Pare e toque em Registrar sintoma. Com dor no peito, desmaio ou falta de ar forte, procure ajuda na hora." },
    { target: "treino-relogio", title: "Usa Apple Watch?", text: "No fim do treino, copie do relógio as calorias e os batimentos. Se não usa, deixe em branco." },
  ] },
  "treino-descanso": { steps: [
    { target: "descanso-tempo", title: "Hora de descansar", text: "Este é o tempo que falta para a próxima série. A contagem continua enquanto você lê." },
    { target: "descanso-botoes", title: "Precisa de mais tempo?", text: "Toque em +15s ou em Pausar. Já está pronto? Toque em Encerrar descanso." },
  ] },
  "treino-nao-posso": { steps: [
    { target: "pular-motivo", title: "O que aconteceu?", text: "Escolha o motivo. Ele fica anotado para você lembrar depois." },
    { target: "pular-troca", title: "Trocar por outro", text: "Toque para ver exercícios parecidos e escolha um. Depois toque em Substituir." },
    { target: "pular-botoes", title: "Ou só pular", text: "Apenas pular passa para o próximo exercício. O resto do treino continua igual." },
  ] },
  "treino-sintoma-form": { steps: [
    { target: "sintoma-tipo", title: "O que você sentiu?", text: "Escolha na lista o que mais parece com o que você sente." },
    { target: "sintoma-forca", title: "Qual a força?", text: "Arraste a bolinha: 0 é quase nada e 10 é muito forte." },
    { ...save("salvar", "Salvar sintoma"), text: "Toque em Salvar sintoma para ficar anotado neste treino. Sair antes disso não guarda nada." },
  ] },
  "treino-fim": { needs: "treino-novo", steps: [
    TAGS("#fim-tags"),
    { target: "treino-novo", tap: true, title: "Treino guardado", text: "Já está tudo salvo. Toque aqui quando quiser montar o próximo." },
  ] },
  "treino-historico": { needs: "treino-comparar", onSight: true, steps: [
    { target: "treino-comparar", title: "Comparar os seus treinos", text: "Mostra a média dos treinos com uma tag e sem ela. Serve para ver, por exemplo, se treinar cansado muda muito." },
    { target: "treino-guiados", title: "Treinos que você já fez", text: "Os que você fez com o fyt ficam aqui. Toque em Adicionar tags para lembrar como foi." },
    { target: "treino-gravados", title: "Treinos do relógio", text: "Estes vieram do Apple Saúde. Você não precisa digitar nada." },
  ] },
  "treino-tags": { steps: [TAGS("#treino-tags"), SAVE] },

  // ---------- jejum ----------
  jejum: { needs: "jejum-protocolos", steps: [
    { target: "jejum-protocolos", title: "Quantas horas de jejum?", text: "O primeiro número são as horas sem comer; o segundo, as horas em que pode comer. O cadeado pede liberação do médico." },
    { target: "#fast-glucose", example: { "#fast-glucose": "98" }, title: "Mediu a glicemia?", text: "Escreva o número. Se estiver baixa, o fyt não deixa começar. Se não mediu, deixe em branco." },
    { target: "jejum-perguntas", title: "Duas perguntas importantes", text: "Marque a primeira se já falou com quem cuida da sua saúde. Marque a segunda só se estiver passando mal." },
    { target: "jejum-avisos", title: "Por que não deixa iniciar?", text: "Quando algo impede o jejum, o motivo aparece aqui. As outras orientações também." },
    { target: "jejum-iniciar", tap: true, title: "Começar a contar", text: "Toque aqui na hora em que parar de comer. O relógio começa na mesma hora." },
    { target: "jejum-historico", title: "Os seus jejuns", text: "Ficam guardados aqui, com a glicemia, a água e os sintomas de cada um." },
  ] },
  "jejum-andamento": { needs: "jejum-tempo", steps: [
    { target: "jejum-tempo", title: "Quanto falta", text: "O tempo continua contando com o fyt fechado. Não precisa deixar a tela aberta." },
    { target: "jejum-agua", tap: "jejum-copo", title: "Bebeu água?", text: "Um toque anota um copo de 250 ml. Beba aos poucos, durante todo o jejum." },
    { target: "jejum-encerrar", tap: true, title: "Vai comer ou passou mal?", text: "Toque em Encerrar agora. Parar antes não é problema: a sua segurança vem primeiro." },
  ] },
  "jejum-encerrar-form": { steps: [
    { target: "#end-reason", example: { "#end-reason": "Almoço em família" }, title: "Por que parou?", text: "Escreva com as suas palavras. Pode deixar em branco." },
    { target: "#end-glucose", example: { "#end-glucose": "95" }, title: "Glicemia de agora", text: "Se mediu, escreva o número. Se não mediu, deixe em branco." },
    { target: "salvar", tap: true, title: "Terminar o jejum", text: "Só termina depois de tocar em Confirmar encerramento. Se abriu sem querer, feche no X." },
  ] },

  // ---------- corpo ----------
  corpo: { needs: "#body-date", steps: [
    { target: "#body-date", title: "Quando você mediu?", text: "Já vem com a hora de agora. Mude só se mediu em outro momento." },
    { target: "corpo-abas", title: "Balança ou fita métrica", text: "Balança tem o peso e a gordura. Fita métrica tem cintura, braço e outras medidas." },
    { target: "#measure-weightKg", example: { "#measure-weightKg": "82,4" }, title: "Escreva só o que mediu", text: "Pode preencher apenas o peso. Os outros campos ficam em branco, sem problema." },
    save("corpo-salvar", "Salvar coleta"),
    { target: "corpo-grafico", title: "Está subindo ou descendo?", text: "Escolha Peso, Composição ou Medidas. Os números 8, 16 e Tudo dizem quantas medições entram no desenho." },
    { target: "corpo-coletas", title: "O que já foi anotado", text: "Todas as medições ficam aqui. O lápis corrige e a lixeira apaga, sempre perguntando antes." },
  ] },

  // ---------- tratamento ----------
  tratamento: { needs: "trat-aplicacao", steps: [
    { target: "trat-aplicacao", tap: true, title: "Aplicou o remédio?", text: "Toque em Aplicação para anotar o dia, a dose e o lugar do corpo. Serve também para as que você já fez." },
    { target: "trat-sintoma", tap: true, title: "Sentiu algum enjoo ou dor?", text: "Anote em Sintoma. O fyt mostra quantos dias depois da aplicação isso apareceu." },
    { target: "trat-plano", tap: true, title: "O que o médico definiu", text: "Em Plano ficam o remédio e de quantos em quantos dias aplicar. O fyt não escolhe dose." },
    { target: "trat-proxima", title: "Quando é a próxima", text: "O fyt conta os dias a partir da última. Toque em Lembrar neste aparelho para receber um aviso no dia." },
    { target: "trat-seringa", title: "Quanto puxar na seringa", text: "Para quem usa frasco: com o rótulo cadastrado no Estoque, mostra em qual número da seringa a dose fica." },
    { target: "trat-abas", title: "O resto está nestas abas", text: "Doses, Sintomas, Evolução do peso e Estoque dos remédios. Toque em uma para abrir." },
  ] },
  "tratamento-doses": { needs: "trat-linha", onSight: true, steps: [
    { target: "trat-linha", title: "O caminho das doses", text: "Mostra cada dose que você já usou e por quanto tempo. A atual tem a bolinha amarela." },
    { target: "trat-rodizio", title: "Onde aplicar da próxima vez", text: "O quadro amarelo é o lugar há mais tempo sem uso. Trocar o lugar ajuda a não irritar a pele." },
    PENCIL,
  ] },
  "tratamento-sintomas": { needs: "sint-ajuda", steps: [
    { target: "sint-diario", title: "O seu diário", text: "Tudo o que você anotou, com a data. Mostre ao médico na consulta." },
    { target: "sint-ajuda", title: "Quando é urgente", text: "Se sentir um destes sinais, não espere a consulta: procure ajuda na hora." },
  ] },
  "tratamento-evolucao": { needs: "evo-numeros", steps: [
    { target: "evo-numeros", title: "O que mudou até aqui", text: "Quanto o peso mudou desde o início e o ritmo por semana. Um traço quer dizer que ainda falta informação." },
    { target: "evo-peso", title: "Peso e dose juntos", text: "As linhas tracejadas mostram quando a dose mudou. O peso vem da tela Corpo." },
    { target: "evo-curva", title: "Uma ideia, não uma medida", text: "É uma estimativa do remédio no corpo. Não use para decidir dose nem dia de aplicar." },
    { target: "evo-exames", title: "Antes e depois", text: "Compara os exames que você lançou no Histórico de saúde, de antes e de depois do início do tratamento." },
  ] },
  "tratamento-estoque": { needs: "est-novo", steps: [
    { target: "est-novo", tap: true, title: "Comprou o remédio?", text: "Toque em Caneta ou frasco e copie o que está na caixa. O fyt mostra quanto resta e avisa antes de vencer." },
    { target: "est-item", title: "Quanto ainda tem", text: "A conta diminui sozinha a cada aplicação que você anotar com este item." },
  ] },
  "form-aplicacao": { steps: [
    { target: "#saude-takenAt", title: "Quando aplicou?", text: "Já vem com a hora de agora. Para uma aplicação antiga, toque e mude a data." },
    { target: "#saude-stockId", title: "De qual caixa saiu?", text: "Escolha o item e o fyt desconta do estoque. Se não quiser, escolha Não descontar." },
    { target: "#saude-doseMg", title: "A dose que aplicou", text: "Copie da caneta ou da receita, em mg. Confira antes de salvar." },
    { target: "#saude-site", title: "Em que parte do corpo?", text: "Já vem a sugestão do rodízio. Se aplicou em outro lugar, toque e troque." },
    SAVE,
  ] },
  "form-sintoma": { steps: [
    { target: "#saude-symptom", title: "O que você sentiu?", text: "Escolha na lista. Se foram dois sintomas, anote um de cada vez." },
    { target: ["#saude-intensity", "#saude-recordedAt"], title: "Qual a força e quando", text: "Diga se foi leve ou forte e em que hora começou." },
    { target: "#saude-notes", example: { "#saude-notes": "Passou depois do almoço" }, title: "Quer explicar melhor?", text: "Escreva o que ajudaria o médico a entender. Pode deixar em branco." },
    SAVE,
  ] },
  "form-plano": { steps: [
    { target: "#saude-medication", title: "Qual é o remédio?", text: "Escreva o nome como está na receita." },
    { target: "#saude-intervalDays", title: "De quantos em quantos dias", text: "Copie da receita. Uma vez por semana são 7 dias." },
    { target: "#saude-reminderTime", title: "Hora do aviso", text: "A que horas o fyt deve lembrar você no dia da aplicação." },
    { target: ["#saude-nextDoseMg", "#saude-nextDoseFrom"], title: "O médico vai mudar a dose?", text: "Anote a dose nova e o dia em que ela começa. Se nada vai mudar, deixe em branco." },
    SAVE,
  ] },
  "form-estoque": { steps: [
    { target: ["#saude-doseMg", "#saude-volumeMl"], title: "Copie do rótulo", text: "mg é a quantidade de remédio em cada caneta ou frasco. mL é o líquido, só para quem usa frasco e seringa." },
    { target: "#saude-quantity", title: "Quantas você comprou?", text: "Conte as canetas ou os frascos desta compra." },
    { target: "#saude-split", title: "Dá para uma vez ou mais?", text: "Diga se cada caneta ou frasco serve para uma aplicação ou para mais de uma. Na dúvida, veja a bula." },
    { target: ["#saude-lot", "#saude-expiresOn"], title: "Lote e validade", text: "Estão impressos na caixa. Com a validade, o fyt avisa antes de vencer." },
    SAVE,
  ] },

  // ---------- histórico de saúde ----------
  saude: { needs: "saude-registro", steps: [
    { target: "saude-registro", tap: true, title: "Foi ao médico?", text: "Toque em Registro para guardar consulta, receita, vacina ou atestado, com a data." },
    { target: "saude-resultado", tap: true, title: "Chegou um exame?", text: "Toque em Resultado e copie o número do laudo. Com dois ou mais, aparece um gráfico." },
    { target: "saude-imprimir", tap: true, title: "Levar para a consulta", text: "Junta tudo em um resumo para imprimir ou salvar em PDF e mostrar ao médico." },
    { target: "saude-abas", title: "Quatro jeitos de ver", text: "Resumo, Exames, tudo por data em Linha do tempo, e os PDFs em Arquivos." },
    { target: "saude-perguntas", title: "Não esqueça de perguntar", text: "Anote aqui as dúvidas para a próxima consulta. Depois de resolver, marque o quadrinho." },
    { target: "saude-ultimos", title: "Os exames mais recentes", text: "Cada quadro diz se está na faixa do laudo. Toque nele para ver como mudou com o tempo." },
    { target: "saude-ficha", title: "A sua ficha", text: "Doenças, remédios, alergias e cirurgias. Toque no + para incluir e no nome para corrigir." },
  ] },
  "saude-exames": { needs: "exames-busca", steps: [
    { target: "exames-evolucao", title: "Como este exame mudou", text: "A faixa verde é o normal do seu laudo. Os pontos são os seus resultados." },
    { target: "exames-busca", title: "Achar um exame", text: "Escreva parte do nome. Fora da faixa mostra só os que merecem atenção." },
    { target: "exames-lista", title: "Todos os seus exames", text: "Toque em um deles para ver o gráfico e os resultados antigos." },
  ] },
  "saude-linha": { needs: "linha-filtros", steps: [
    { target: "linha-filtros", title: "Ver só um tipo", text: "Toque em um tipo, como Consulta, e o resto some da lista. Tudo traz de volta." },
    { target: "linha-tags", title: "Ver só uma tag", text: "Toque em uma tag para ver o que tem a ver com ela. Toque de novo para voltar." },
    { target: "linha-item", title: "Cada fato da sua saúde", text: "O mais novo fica em cima. Se tiver um PDF ligado, toque no nome dele para abrir." },
    PENCIL,
  ] },
  "saude-arquivos": { needs: "arquivos-enviar", steps: [
    { target: "arquivos-enviar", tap: true, title: "Guardar um PDF ou uma foto", text: "Toque em Enviar arquivos e escolha no aparelho. Pode mandar vários de uma vez. Só a sua conta abre." },
    { target: "arquivos-lista", title: "Os seus documentos", text: "Toque em Abrir para ver. Guarde também os originais, porque a cópia de segurança não leva os PDFs." },
  ] },
  "form-item": { steps: [
    { target: "#saude-title", title: "O que quer guardar?", text: "Escreva de um jeito que você reconheça depois. É o nome que aparece na lista." },
    { target: "#saude-detail", title: "Quer explicar melhor?", text: "Um detalhe que ajude você ou o médico. Pode deixar em branco." },
    SAVE,
  ] },
  "form-registro": { steps: [
    { target: "#saude-title", example: { "#saude-title": "Consulta com o clínico" }, title: "Dê um nome", text: "É o que vai aparecer na linha do tempo." },
    { target: "#saude-category", title: "Que tipo é?", text: "Consulta, exame, vacina, receita. Serve para achar mais rápido depois." },
    { target: ["#saude-eventDate", "#saude-datePrecision"], title: "Quando foi?", text: "Não lembra o dia? Escolha Só mês e ano ou Só o ano, ao lado." },
    TAGS("#saude-tags"),
    { target: "#saude-documents", title: "Tem um PDF?", text: "Escreva aqui o nome do arquivo. Depois envie o PDF na aba Arquivos, e os dois se juntam sozinhos." },
    SAVE,
  ] },
  "form-resultado": { steps: [
    { target: "#saude-marker", example: { "#saude-marker": "Colesterol LDL" }, title: "Qual exame?", text: "Comece a escrever e escolha na lista. Para os mais comuns, a unidade já vem preenchida." },
    { target: "#saude-value", example: { "#saude-value": "98" }, title: "O número do laudo", text: "Copie igual está no papel. Pode usar vírgula." },
    { target: ["#saude-refLow", "#saude-refHigh"], title: "O que é normal", text: "Copie a faixa de referência do laudo. Se só tiver um número, como até 130, preencha só um dos campos." },
    { target: "#saude-collectedOn", title: "Dia em que colheu", text: "É a data da coleta, não a do dia em que o resultado ficou pronto." },
    SAVE,
  ] },

  // ---------- atividade ----------
  atividade: { needs: "ativ-numeros", steps: [
    { target: "ativ-numeros", title: "O que o relógio contou", text: "Os números do registro mais recente: passos, batimentos e calorias." },
    { target: "ativ-sinais", title: "Coração e sono", text: "Estes gráficos se montam sozinhos com o que vem do relógio. Não há nada para preencher." },
    { target: ["#activity-steps", "#activity-activeCalories"], example: { "#activity-steps": "6500", "#activity-activeCalories": "320" }, title: "Quer anotar à mão?", text: "Preencha só o que souber. Pode ser apenas os passos." },
    save("ativ-salvar", "Salvar registro"),
    { target: "ativ-importar", title: "Trazer de outro aplicativo", text: "Já tem o arquivo do Apple Saúde ou do Strava? Toque e escolha. O mesmo arquivo não entra duas vezes." },
  ] },

  // ---------- metas ----------
  metas: { needs: "metas-aneis", steps: [
    { target: "metas-aneis", title: "Quanto falta hoje", text: "O círculo se completa quando você chega na meta do dia. Os números vêm da tela Atividade." },
    { target: "metas-sugestao", tap: true, title: "Não sabe por onde começar?", text: "Aplicar sugestão preenche os campos com base nos seus últimos dias. Dá para mudar depois." },
    { target: "#goal-steps", title: "Mude como quiser", text: "Cada quadro é uma meta. Comece com um número fácil de cumprir e aumente aos poucos." },
    { target: "#goal-weight", title: "O peso que você quer", text: "Combine com quem cuida da sua saúde. A tela Tratamento usa este número para a previsão." },
    save("metas-salvar", "Salvar metas"),
    { target: "metas-relogio", title: "Tem Apple Watch?", text: "O fyt não muda as metas do relógio. Siga estes passos para deixar os dois iguais." },
  ] },

  // ---------- marmitas ----------
  "marmitas-vazio": { needs: "marmitas-carregar", steps: [
    { target: "marmitas-carregar", tap: true, title: "Comece pelo seu plano", text: "Toque em Carregar plano e escolha o arquivo com as receitas. Só a sua conta vê." },
  ] },
  marmitas: { needs: "marmitas-receitas", steps: [
    { target: "marmitas-receita", tap: "marmitas-abrir", title: "Vai cozinhar?", text: "Toque em Ver receita completa para abrir os ingredientes e o passo a passo." },
    { target: "marmitas-frescos", title: "Não vai ao congelador", text: "Estes itens estragam se congelar. Deixe na geladeira e prepare na hora." },
    { target: "marmitas-compras", title: "Lista de compras", text: "O que comprar além dos ingredientes principais. Vale abrir no mercado." },
    { target: "marmitas-plano", title: "Recebeu outro plano?", text: "Trocar plano coloca um novo no lugar deste. Remover tira o atual, perguntando antes." },
  ] },

  // ---------- ajustes ----------
  ajustes: { needs: "#profile-settings-name", steps: [
    { target: ["#profile-settings-name", "#profile-settings-birthdate"], title: "Comece por você", text: "Nome, idade, altura e peso. O fyt usa isto nas contas das outras telas." },
    { target: "ajustes-saude", title: "Sobre a sua saúde", text: "Marque só o que o seu médico confirmou. Estas respostas mudam os avisos e as travas do jejum." },
    save("ajustes-salvar", "Salvar perfil"),
    { target: "ajustes-conta", title: "Proteger a sua conta", text: "Aqui você troca a senha e liga o código de segurança. Perdeu o celular? Use Sair de todos os aparelhos." },
    { target: "ajustes-menu", title: "Menu mais simples", text: "Desmarque o que você não usa e ele some do menu. Nada é apagado: marque de novo e ele volta." },
    { target: "ajustes-copia", title: "Guardar uma cópia", text: "Exportar baixa um arquivo com os seus dados. Vale fazer de vez em quando." },
    { target: "ajustes-tutorial", title: "Estes balões", text: "Aqui você desliga as explicações ou pede para ver todas de novo." },
  ] },
};

const byRoute: Record<string, string[]> = {
  "/": ["inicio"],
  "/treino": ["treino-fim", "treino-serie", "treino-exercicio", "treino-pronto", "treino", "treino-historico"],
  "/jejum": ["jejum-andamento", "jejum"],
  "/corpo": ["corpo"],
  "/tratamento": ["tratamento", "tratamento-doses", "tratamento-sintomas", "tratamento-evolucao", "tratamento-estoque"],
  "/saude": ["saude", "saude-exames", "saude-linha", "saude-arquivos"],
  "/atividade": ["atividade"],
  "/metas": ["metas"],
  "/marmitas": ["marmitas-vazio", "marmitas"],
  "/ajustes": ["ajustes"],
};
export const routeGuides = Object.values(byRoute).flat();

/** Guias possíveis agora, na ordem em que devem aparecer. Com um diálogo aberto, só vale o dele. */
export const guidesFor = (route: string, layer: string | null, covered: boolean) => covered ? (layer && guides[layer] ? [layer] : []) : byRoute[route] ?? [];

/** No primeiro acesso, o que já foi explicado em outra tela fica de fora. */
export const freshSteps = (guide: Guide, seen: string[]) => guide.steps.filter(step => !step.once || !seen.includes(`c:${step.once}`));
/** Ao rever, aparece tudo, sem repetir o mesmo assunto na mesma volta. */
export function reviewSteps(ids: string[]) {
  const told = new Set<string>();
  return ids.flatMap(id => guides[id].steps).filter(step => { if (!step.once) return true; if (told.has(step.once)) return false; told.add(step.once); return true; });
}
