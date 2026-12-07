/* ============================================================================
   ALEC PUBLIC REGISTRATION & ONLINE EXAMS MODULE
   Native portal replacement for Google Forms with automatic Pauta ALEC sync
   ============================================================================ */
(function () {
  "use strict";

  const ANSWER_KEYS_STORAGE = "ce_alec_exam_answer_keys_v1";
  const SUBMISSIONS_STORAGE = "ce_alec_exam_submissions_v1";
  const DELETED_ALEC_IDS_STORAGE = "ce_deleted_alec_ids_v1";

  function getDeletedAlecIds() {
    try {
      const raw = localStorage.getItem(DELETED_ALEC_IDS_STORAGE);
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr.map((x) => String(x)) : []);
    } catch (_) {
      return new Set();
    }
  }

  function markAlecDeleted(id) {
    const s = String(id || "").trim();
    if (!s) return;
    try {
      const set = getDeletedAlecIds();
      set.add(s);
      localStorage.setItem(DELETED_ALEC_IDS_STORAGE, JSON.stringify([...set].slice(-500)));
    } catch (_) {}
  }

  const ALEC_EXAMS_CATALOG = [
  {
    "key": "fase_1_aula_1",
    "scoreField": "fase_1_aula_1",
    "phase": 1,
    "lesson": 1,
    "titlePt": "Exame Fase 1 — Aula 1",
    "titleEn": "Phase 1 Exam — Lesson 1",
    "originalTitle": "Exame 1Fase 1Trimestre-3 2026",
    "description": "EXAME AULA 1 FASE 1 Trimestre-3 2026",
    "questions": [
      {
        "id": "q_1",
        "title": "1) O que é liderança conforme definido no manual?",
        "options": [
          "A. Liderança é o processo de guiar, dirigir e comandar os outros.",
          "B. A liderança é uma oportunidade extraordinária de fazer algo, significa ajudar os outros a experimentar a liberdade.",
          "C. Liderança significa ser uma luz para o seu mundo.",
          "D. Todas as opções acima"
        ]
      },
      {
        "id": "q_2",
        "title": "2) Que escritura diz: “Todos vós sois filhos da luz e filhos do dia; nós não somos da noite nem das trevas”",
        "options": [
          "A. 1 Tessalonicenses 5:5",
          "B. Efésios 3:1",
          "C. Salmos 1: 2"
        ]
      },
      {
        "id": "q_3",
        "title": "3) Qual das alternativas abaixo é definição de luz conforme lhe foi ensinado neste treinamento?",
        "options": [
          "A. Luz é eletricidade",
          "B. Luz é o que se manifesta; a luz ilumina .",
          "C. A luz é uma lanterna."
        ]
      },
      {
        "id": "q_4",
        "title": "4) Quando Deus disse a Jeremias que o escolheu para ser um profeta para as nações, sua primeira resposta foi “…………………………”, mas Deus rapidamente o repreendeu a Deus.",
        "options": [
          "A. Sim Senhor, eu farei isso.",
          "B. Ah, Senhor DEUS! eis que não posso falar, porque sou uma criança",
          "C. Estou ocupado, por favor envie outra pessoa."
        ]
      },
      {
        "id": "q_5",
        "title": "5) Quando Deus chamou Jeremias, Ele o fez profeta?",
        "options": [
          "A. Para sua família",
          "B. Para sua nação",
          "C. Para as nações"
        ]
      },
      {
        "id": "q_6",
        "title": "6) Quando Deus o chama para fazer algo, quer dizer que:",
        "options": [
          "A. Você não deve aceitar a chamada",
          "B. Ele deu a você o poder para fazer isso",
          "C. Você precisa primeiro verificar com seus pais, amigos ou irmãos"
        ]
      },
      {
        "id": "q_7",
        "title": "7) Como filho de Deus você tem tudo para ser um líder, Deus conta com você para a salvação de muitos.",
        "options": [
          "A. verdadeiro",
          "B. Falso"
        ]
      },
      {
        "id": "q_8",
        "title": "8)“Vós não me escolhestes, mas eu vos escolhi e vos ordenei para irdes e dar frutos, e para que os vossos frutos permanecem;. ”Que versículo da Bíblia é este?",
        "options": [
          "A. 1 João 3:12",
          "B. João 15:16",
          "C. 2 João 2: 6"
        ]
      },
      {
        "id": "q_9",
        "title": "9) Qual das afirmações a seguir é verdadeira sobre você?",
        "options": [
          "A. Eu preciso trabalhar duro primeiro para que Jesus possa me escolha e me tornar produtivo.",
          "B. Jesus fez de você uma pessoa inútil",
          "C. Jesus te trouxe  a uma vida de poder, fecundidade e produtividade, você foi escolhido, ordenado, comissionado e designado para produzir resultados duradouros."
        ]
      },
      {
        "id": "q_10",
        "title": "10) Deus chamou você para viver uma vida de honra e dignidade",
        "options": [
          "A. verdadeiro",
          "B. Falso"
        ]
      },
      {
        "id": "q_11",
        "title": "11) De acordo com o manual de treinamento, o que esse versículo da bíblia significa para você; “Conforme seu divino poder nos deu todas as coisas que dizem respeito à vida e à piedade, pelo conhecimento daquele que nos chamou para a glória e a virtude:”",
        "options": [
          "A. Deus chamou você para viver uma vida de honra e dignidade",
          "B. Ele espera que você seja um exemplo para muitos, vivendo uma vida de domínio, sucesso e excelência.",
          "C. Você deve manifestar Sua glória e beleza",
          "D. Todas as opções acima"
        ]
      },
      {
        "id": "q_12",
        "title": "12) Mas vós sois a geração eleita, o sacerdócio real, a nação santa, o povo adquirido, para que anuncieis as virtudes daquele que vos chamou das trevas para a sua maravilhosa luz;”",
        "options": [
          "A. Salmos 12: 4",
          "B. 1 Pedro 2: 9",
          "C. Colossenses 3:16"
        ]
      },
      {
        "id": "q_13",
        "title": "13) Quando Jesus disse que muitos são chamados, mas poucos são escolhidos, o chamado a que Ele se referia é o chamado de;",
        "options": [
          "A. Salvação, que foi feita para o mundo inteiro",
          "B. Pedro",
          "C. João"
        ]
      },
      {
        "id": "q_14",
        "title": "14) Aqueles que crêem e são salvos são os escolhidos, santificados e separados do mundo, para Deus.",
        "options": [
          "A. Falso",
          "B. Verdadeiro"
        ]
      },
      {
        "id": "q_15",
        "title": "15) Qual das afirmações abaixo é verdadeira?",
        "options": [
          "A. O Senhor nos escolheu em um momento em que nem mesmo o conhecíamos.",
          "B. Deus escolheu você antes da fundação do mundo",
          "C. Agora que você nasceu de novo, você foi escolhido do mal e da decadência que existem no mundo, para uma vida de glória sem fim.",
          "D. Todas as opções acima"
        ]
      },
      {
        "id": "q_16",
        "title": "16) Qual versículo da bíblia diz “muitos são chamados, mas poucos são escolhidos”",
        "options": [
          "A. Mateus 5:22",
          "B. Lucas 4:12",
          "C. Mateus 22:14"
        ]
      },
      {
        "id": "q_17",
        "title": "17) Ser escolhido é superior que ser chamado",
        "options": [
          "A. False",
          "B. Verdadeiro"
        ]
      },
      {
        "id": "q_18",
        "title": "18) Quando Deus te chama, isso significa:",
        "options": [
          "A. que você tem que duvidar de si mesmo ou da chamada",
          "B. que você tem que confiar em sua própria força",
          "C. que ele deu a você tudo o que você precisa para cumpri-lo com sucesso"
        ]
      },
      {
        "id": "q_19",
        "title": "19) Por que é importante que os cristãos aceitem o chamado de Deus?",
        "options": [
          "A. Porque com esse trabalho seram pagos.",
          "B. Porque eles têm medo de perder sua salvação",
          "C. Porque o mundo está esperando a manifestação dos filhos de Deus"
        ]
      },
      {
        "id": "q_20",
        "title": "20) O que acontece quando você aceita o chamado de Deus para sua vida?",
        "options": [
          "A. Deus irá dirigir o seu caminho em Sua perfeita vontade para a sua vida",
          "B. Você será imediatamente levado para o céu",
          "C. Você ficará confuso"
        ]
      }
    ]
  },
  {
    "key": "fase_1_aula_2",
    "scoreField": "fase_1_aula_2",
    "phase": 1,
    "lesson": 2,
    "titlePt": "Exame Fase 1 — Aula 2",
    "titleEn": "Phase 1 Exam — Lesson 2",
    "originalTitle": "EXAMEN FASE 1- AULA 2",
    "description": "ALEC 2026- TRIMESTRE 3",
    "questions": [
      {
        "id": "q_1",
        "title": "1) Qual é a principal razão pela qual Deus deixou-te na terra depois de teres nascido de novo ?",
        "options": [
          "A. Para compares carros e casas e desfrutar a vida vivendo para si mesmo;",
          "B. Para Ganhar almas, sendo uma testemunha eficaz da Palavra;",
          "C. Ser frutífero e produtivo na vida"
        ]
      },
      {
        "id": "q_2",
        "title": "2) Qual é o negócio numero um de Deus ?",
        "options": [
          "A. Fazer prosperar pessoas",
          "B. Expulsar demónios;",
          "C. Ganhar almas"
        ]
      },
      {
        "id": "q_3",
        "title": "3) Qual  é a diferença entre Salvar almas e Ganhar almas  ?",
        "options": [
          "A. No primeiro caso a pessoa a qual pregamos nasce denovo e no segundo caso ela nasce de novo e é ensinada a observar os principios do Cristianismo até que Cristo seja formado",
          "B. Não há diferença",
          "C. No primeiro caso a alma é ensinada a observar os principios do Cristianismo até que Cristo seja formado enquanto na segunda é apenas quando ela aceita o evangelho e nasce denovo"
        ]
      },
      {
        "id": "q_4",
        "title": "4) O que devo fazer depois de ganhar uma alma para Cristo?",
        "options": [
          "A. Convide-os para a igreja.",
          "B. Convide-os para sua celula",
          "C. Acompanhe-os para saber como estão indo",
          "D. Todas as opções acima"
        ]
      },
      {
        "id": "q_5",
        "title": "5) De acordo com Romanos 10:13-15,em ordem quais são as acções necessárias para que alguém receba a vida eterna e seja salvo ?",
        "options": [
          "A. Primeiro devem ser enviados, para que possam pregar, para que outros possam ouvir, para que creiam  e possam invocar o senhor, para que sejam salvos",
          "B. Falar do Evangelho",
          "C. Confessar com as suas bocas e crerem e seu coração"
        ]
      },
      {
        "id": "q_6",
        "title": "6) Qual é a coisa mais importante  sobre o cristianismo que você deve comunicar àqueles a quem testemunhas ?",
        "options": [
          "A. João 3:16",
          "B. Genesis 1:26",
          "C. Hebreus 11:1"
        ]
      },
      {
        "id": "q_7",
        "title": "7) Quem é o autor desta escritura ou passagem Biblica em Mateus 12:30 (msg)  \"Isto é guerra, e não há terreno neutro. Se não estás do meu lado, és o inimigo; se não estás a ajudar, estás a piorar as coisas\".   ? E o que isso significa para você ?",
        "options": [
          "A. Jesus. E isso significa que Juntas-te a Ele na Sua missão e no Seu trabalho",
          "B. Jesus. E isso significa que não deves sentar-te no lugar da desobediência",
          "C. Jesus. E isso significa que se ele é realmente o seu Senhor, fazeis o que ele disse e isso é Sabedoria.",
          "D. Todas as opções acima."
        ]
      },
      {
        "id": "q_8",
        "title": "8)   Há uma forma de conhecer e experimentar Deus através da partilha de Jesus que nunca conhecerá mesmo com vinte anos de estudo bíblico. Concorda ?",
        "options": [
          "A. Sim",
          "B. Não"
        ]
      },
      {
        "id": "q_9",
        "title": "9) Há uma profundidade em Deus que nenhum homem saberá até começar a testemunhar. Há um poder no Reino de Deus que só será libertado dentro do seu sistema quando começar a partilhar a Palavra sobre Jesus. Há sinais e maravilhas que nunca verão até começarem a pregar o evangelho.",
        "options": [
          "A. verdadeiro",
          "B. Falso"
        ]
      },
      {
        "id": "q_10",
        "title": "10) O que significa ganhar almas segundo o nosso Homem de Deus Rev.Dr Chris Oyakilome ?",
        "options": [
          "A. Significa salvar a alma, fazer com que aceite Jesus como Senhor e Salvador.",
          "B. Significa levar a salvação, ensinar-los a observar o evangelho, discipular aqueles que alcançamos e finalmente aloca-los a igreja",
          "C. Significa sair as ruas e falar sobre Jesus.",
          "D. Significa levar a alma de outra pessoa."
        ]
      },
      {
        "id": "q_11",
        "title": "11) Quais são algumas das coisas que devem ser feitas para ganhar um potencial convertido para a célula?",
        "options": [
          "A. Desenvolva um relacionamento entre o potencial convertido e os membros ou um membro da célula.",
          "B. Traga essa pessoa para o grupo de células. Durante a reunião, o recém-chegado deve testemunhar o amor entre os membros, ouvir os testemunhos, a mensagem e observar o compromisso dos outros membros com o senhor nas orações.",
          "C. Depois dessa reunião, o líder deve ser apresentado  pessoalmente e em seguida, perguntar-lhe como ele se sentiu a respeito da reunião e, em seguida, incentivá-lo a comparecer na próxima reunião. Ele deve então ser apresentado ao resto dos membros como um novo membro",
          "D. Todas as opções acima"
        ]
      },
      {
        "id": "q_12",
        "title": "12) Por que um ganhador de almas deve iniciar uma conversa?",
        "options": [
          "A. Isso é muito fundamental, pois ganhar almas é quase impossível sem realmente falar com alguém de qualquer forma.",
          "B. Ele tem que esperar que a pessoa cumprimente primeiro",
          "C. Ele não deve iniciar uma conversa com ninguém"
        ]
      },
      {
        "id": "q_13",
        "title": "13) Por que você deve sorrir ao ganhar almas?",
        "options": [
          "A. Isso aquece o coração de quem o recebe e imediatamente faz com que ele dê atenção a você.",
          "B. Para mostrar às almas que você é bonito e seus dentes são brancos e limpos",
          "C. Você não deve sorrir; você deve olhar sério para que eles possam acreditar que Jesus está realmente vivo"
        ]
      },
      {
        "id": "q_14",
        "title": "14) Como você inicia uma conversa?",
        "options": [
          "A. Comece com um sorriso",
          "B. Seja o primeiro a cumprimentar",
          "C. Todas as opções acima"
        ]
      },
      {
        "id": "q_15",
        "title": "15) Um ganhador de almas é muito vital para garantir o crescimento e maturidade da igreja",
        "options": [
          "A.verdadeiro",
          "B. Falso"
        ]
      },
      {
        "id": "q_16",
        "title": "16) O que é que um recém chegado deve testemunhar na celula para que crie abertura de modo que influencie a sua estadia ?",
        "options": [
          "A. Durante a reunião,  o recém-chegado deve testemunhar o amor entre os membros, ouve os testemunhos, a mensagem e observa o compromisso dos membros com o senhor nas orações",
          "B. Durante a reunião,  o recém-chegado deve testemunhar um ambiente em que cada um está preocupado consigo mesmo e ao terminar a reunião cada um sai sem saudar os irmaos.",
          "C. Durante a reunião,  o recém-chegado deve testemunhar um ambiente comum cheio de regras"
        ]
      },
      {
        "id": "q_17",
        "title": "17) Quem é o autor desta escritura em Romanos 10,15 \"Quão belos são os pés dos que pregam o evangelho da paz, e trazem boas notícias de coisas boas\"!",
        "options": [
          "A. Jesus;",
          "B. Romanos;",
          "C. Paulo;"
        ]
      },
      {
        "id": "q_18",
        "title": "18) A oração de um ganhador de almas deve focar-se em:",
        "options": [
          "A. Orar no espírito para sua  própria edificaçã",
          "B. Orar para que a luz do glorioso evangelho de Cristo brilhe no coração das pessoas que testemunhamos a palavra",
          "C. Orar para que o evangelho seja relevante para as situações das pessoas a quem testemunhamos",
          "D. Orar pela(s) pessoa(s) até que tenhas (m) uma noção de vitória no seu coração.",
          "E. Todas as opções acima",
          "F. Nenhuma das opções acima"
        ]
      },
      {
        "id": "q_19",
        "title": "19) Depois de receber os  que vem pela primeira vez, o líder de célula deve ser apresentado a eles pessoalmente e, em seguida, perguntar como ele se sentiu sobre a reunião de célula.",
        "options": [
          "A. verdadeiro",
          "B. Falso"
        ]
      },
      {
        "id": "q_20",
        "title": "20) Ao ganhar almas, se a pessoa para quem você está pregando ou acompanhando não responder, você deve desistir imediatamente?",
        "options": [
          "A. verdadeiro",
          "B. Falso"
        ]
      }
    ]
  },
  {
    "key": "fase_1_aula_3",
    "scoreField": "fase_1_aula_3",
    "phase": 1,
    "lesson": 3,
    "titlePt": "Exame Fase 1 — Aula 3",
    "titleEn": "Phase 1 Exam — Lesson 3",
    "originalTitle": "EXAME FASE 1- AULA 3",
    "description": "ALEC 2026- TRIMESTRE 3",
    "questions": [
      {
        "id": "q_1",
        "title": "1) O que é dízimo?",
        "options": [
          "A. O dízimo é 10% de sua renda total. É retirado, separado e pago a Deus em sua Igreja local para o trabalho do sacerdócio. É um mandamento de Deus a todos os Seus filhos.",
          "B. A quantidade de dinheiro que você dá a Deus é de acordo com a sua vontade.",
          "C. É 5% da minha renda"
        ]
      },
      {
        "id": "q_2",
        "title": "2) Qual versículo bíblico diz: “Eu vos tenho mostrado todas as coisas, que trabalhando  devemos apoiar os fracos, e lembrar as palavras do Senhor Jesus disse: Mais bem-aventurado é dar do que receber”",
        "options": [
          "A. Romanos 5:12",
          "B. Atos 20:35",
          "C. 1 Pedro 3: 3"
        ]
      },
      {
        "id": "q_3",
        "title": "3) O dízimo santifica sua renda, permitindo que você faça mais com o dinheiro. Além disso, faz com que Deus repreenda o devorador por sua causa.",
        "options": [
          "A. verdadeiro",
          "B. Falso"
        ]
      },
      {
        "id": "q_4",
        "title": "4) O que são ofertas?",
        "options": [
          "A. As ofertas são um presente voluntário em apreço as obras que Deus fez e está fazendo em nossas vidas.",
          "B. É o dinheiro que você dá aos pobres",
          "C. É qualquer coisa que nós damos a Deus."
        ]
      },
      {
        "id": "q_5",
        "title": "5) Quais são os tipos de ofertas que você conhece",
        "options": [
          "A. Livre arbítrio e oferta de sementes",
          "B. Semente profético e de parceria",
          "C. (oferta de ação de graças, oferta no altar, oferta para dedicação, oferta para dar nome, etc.).",
          "D. Todas as opções acima"
        ]
      },
      {
        "id": "q_6",
        "title": "6) É muito essencial trazer algo como oferta quando vamos à presença de Deus. Isso demonstra o quanto O honramos ,esse acto determinará como Ele responde a nós.",
        "options": [
          "A. False",
          "B. Verdadeiro"
        ]
      },
      {
        "id": "q_7",
        "title": "7) O que são os primeiros frutos?",
        "options": [
          "A. É 20% da renda que você recebe a cada 6 meses",
          "B. O primeiro fruto é o primeiro e o melhor. É a primeira renda ou um acréscimo que você recebe em um determinado momento, que pode ser no início do ano ou após a promoção. É sagrado para Deus e envolve a vida do homem. O Primeiro Fruto concentra tudo o que diz respeito a você, incluindo suas finanças para Deus para o período.on 2",
          "C. É um dos nossos braços de parceria"
        ]
      },
      {
        "id": "q_8",
        "title": "8) “E Deus pode fazer abundar toda a graça para convosco; para que vós, tendo sempre toda a suficiência em todas as coisas, possa abundar em toda boa obra ”Declare qual versículo da Bíblia é este.",
        "options": [
          "A. 1 Coríntios 8: 9",
          "B. 1 Corintios 9: 8",
          "C. 2 Coríntios 9: 8"
        ]
      },
      {
        "id": "q_9",
        "title": "9) Um dos princípios mais profundos da Palavra de Deus que garante o aumento contínuo das finanças é o princípio de dar.",
        "options": [
          "A. verdadeiro",
          "B. Falso"
        ]
      },
      {
        "id": "q_10",
        "title": "10) Deus pode agraciá-lo com todas as bênçãos e favor em riqueza. Não se trata apenas de dinheiro. Trata-se de dar e receber. Plante a semente de qualquer coisa boa que você queira da vida em outra pessoa, ela então crescerá e se multiplicará em sua própria vida.",
        "options": [
          "A. verdadeiro",
          "B. Falso"
        ]
      },
      {
        "id": "q_11",
        "title": "11) Enquanto o mundo existir, haverá um tempo para plantar e um tempo para a colheita. Sempre haverá frio e calor, verão e inverno, dia e noite.",
        "options": [
          "A. Gênesis 8:22",
          "B. Mateus 4:3",
          "C. 1 Timóteo 4: 5"
        ]
      },
      {
        "id": "q_12",
        "title": "12) Quais são os benefícios dos dízimos, ofertas e primeiros frutos?",
        "options": [
          "A. Faz de você um ímã para favores",
          "B. Você está excluído do sistema amaldiçoado deste mundo; o diabo e os sistemas deste mundo estão restritos em sua vida.",
          "C. Crie uma parceria divina para a ação de Deus em seus negócios",
          "D. Todas as opções acima"
        ]
      },
      {
        "id": "q_13",
        "title": "13) O que é parceria conforme definido nesta aula?",
        "options": [
          "A. Parceria é quando um marido e uma esposa se unem em um sagrado matrimônio",
          "B. Parceria é um relacionamento entre duas ou mais pessoas que compartilham responsabilidades em uma atividade comum para atingir um objetivo comum.",
          "C. Nenhuma das opções acima"
        ]
      },
      {
        "id": "q_14",
        "title": "14) Quem é parceiro?",
        "options": [
          "A. Um parceiro é aquele que se entende e se alinha com a visão deste Ministério",
          "B. Um parceiro está comprometido em dar regularmente e consistentemente para os vários braços da parceria enquanto ora pelo sucesso dos programas.",
          "C. Um parceiro é aquele que sempre frequenta nossos cultos na igreja e não faz mais nada.",
          "D. Todas as opções acima"
        ]
      },
      {
        "id": "q_15",
        "title": "15) Dar é uma das chaves para a preservação divina.",
        "options": [
          "A. verdadeiro",
          "B. Falso"
        ]
      },
      {
        "id": "q_16",
        "title": "16) Estar em parceria com nosso Homem de Deus, Reverendo Dr. Chris Oyakhilome, significa que você, em espírito de oração e financeiramente, apóia um ou mais de nossos vários braços de parceria que foram projetados para levar o evangelho até os confins da terra.",
        "options": [
          "A. verdadeiro",
          "B. Falso"
        ]
      },
      {
        "id": "q_17",
        "title": "17) Dar o qualifica para ser participante da graça na casa de Deus, pode ser graça para (expansão, perfeição e ser excepcional)",
        "options": [
          "A. verdadeiro",
          "B. Falso"
        ]
      },
      {
        "id": "q_18",
        "title": "18) Qual é a nossa visão?",
        "options": [
          "A. Pregar o Evangelho em todo o mundo",
          "B. Cumprindo o propósito de Deus",
          "C. Levar a presença divina de Deus às nações e povos da terra, demonstrando o caráter do Espírito."
        ]
      },
      {
        "id": "q_19",
        "title": "19) Nossa missão é erguer geração de homens e mulheres que receberão sua herança para cumprir o sonho de Deus.",
        "options": [
          "A. False",
          "B. Verdadeiro"
        ]
      },
      {
        "id": "q_20",
        "title": "20) Qual é o nosso propósito?",
        "options": [
          "A. Nosso propósito é construir um mundo melhor com amor",
          "B. Para alcançar o mundo por Jesus",
          "C. Para trazê-los para sua herança"
        ]
      }
    ]
  },
  {
    "key": "fase_1_aula_4",
    "scoreField": "fase_1_aula_4",
    "phase": 1,
    "lesson": 4,
    "titlePt": "Exame Fase 1 — Aula 4",
    "titleEn": "Phase 1 Exam — Lesson 4",
    "originalTitle": "EXAME FASE 1- AULA 4",
    "description": "ALEC 2026- TRIMESTRE 3",
    "questions": [
      {
        "id": "q_1",
        "title": "1) O que é liderança de célula conforme definido nesta aula?",
        "options": [
          "A. É quando você lidera, orienta e direciona as pessoas para realizar certas coisas.",
          "B. É quando você termina a escola de fundação e começa a pregar",
          "C. É quando você lidera e comanda as pessoas para cumprir seu plano pessoal."
        ]
      },
      {
        "id": "q_2",
        "title": "2) Como líder de célula, você é responsável pelo seguinte",
        "options": [
          "A. O crescimento de sua célula",
          "B. Sua expansão",
          "C. O desenvolvimento de seus membros.",
          "D. Todas as opções acima"
        ]
      },
      {
        "id": "q_3",
        "title": "3) Essas coisas acontecem na liderança, excepto?",
        "options": [
          "A. A liderança move o grupo em direção ao seu objetivo",
          "B. A liderança motiva os membros do grupo para a realização.",
          "C. Ações ou atitudes que obstruem os objetivos do grupo."
        ]
      },
      {
        "id": "q_4",
        "title": "4) Quando você deve acompanhar seus membros",
        "options": [
          "A. O tempo todo",
          "B. Até que Cristo seja formado neles, unindo-os no corpo local de crentes e, finalmente, alcançando outros por meio deles.",
          "C. Somente quando os membros são novos convertidos"
        ]
      },
      {
        "id": "q_5",
        "title": "5) Que tipo de atitude um líder de célula deve ter para com seus membros?",
        "options": [
          "A. Ligue para eles uma vez por mês",
          "B. Ignore seus membros se eles não comparecerem e participarem das reuniões",
          "C. Você deve se preocupar muito com sua célula e membros; a ausência deles em uma reunião deve afetá-lo."
        ]
      },
      {
        "id": "q_6",
        "title": "6) Para manter a eficácia, o líder da célula deve:",
        "options": [
          "A. Treina para a liderança em períodos definidos",
          "B. Construir uma equipe em torno da visão",
          "C. Desenvolva uma visão definitiva",
          "D. Deve se organizar para o crescimento por meio de ganhar almas e atividades de desenvolvimento",
          "E. Todas as opções acima",
          "F. A, B & C"
        ]
      },
      {
        "id": "q_7",
        "title": "7) Explique por que a manutenção de registros é vital no sistema de celulas?",
        "options": [
          "A. Ajuda a monitorar a eficácia de todo o sistema e dos envolvidos",
          "B. As informações armazenadas serão usadas para o benefício de todos, agora e no futuro",
          "C. Representa boa organização, determinação e previsão",
          "D. Todas as opções acima"
        ]
      },
      {
        "id": "q_8",
        "title": "8) Você pode provar seu amor por Jesus fazendo o seguinte:",
        "options": [
          "A. Sirva-o com seu coração",
          "B.Fazendo as coisas que Ele disse. Ele disse para ensiná-los a observar todas as coisas que Ele ordeneu a você",
          "C. Todas as opções acima"
        ]
      },
      {
        "id": "q_9",
        "title": "9) Ser ordenado significa ser habilitado e autorizado. Significa que receber uma habilidade e ser  autorizado a executar essa tarefa.",
        "options": [
          "A. Verdadeio",
          "B. Falso"
        ]
      },
      {
        "id": "q_10",
        "title": "10) “Tu, pois, meu filho, fortalece-te na graça que há em Cristo Jesus. E o que de mim ouviste entre muitas testemunhas, o mesmo confia a homens fiéis, que serão capazes de ensinar a outros também ”. Declare qual versículo da Bíblia é este.",
        "options": [
          "A. 2Timóteo 2: 1-2",
          "B. Lucas 4:10",
          "C. Mateus 5: 5"
        ]
      },
      {
        "id": "q_11",
        "title": "11) Em nosso ministério recebemos uma mensagem definitiva, não pregamos qualquer coisa que lemos em qualquer outro livro, temos uma missão definida e Deus nos deu uma mensagem clara através de nosso Homem de Deus, Pastor Chris.",
        "options": [
          "A. Falso",
          "B. Vedadeiro"
        ]
      },
      {
        "id": "q_12",
        "title": "12) O que é capacitação?",
        "options": [
          "A. Significa que Deus depositou em você tudo o que você precisa para cumprir Seu propósito",
          "B. É quando você acredita em seus músculos físicos",
          "C. É quando sua habilidade está diminuindo"
        ]
      },
      {
        "id": "q_13",
        "title": "13) Suas responsabilidades devem incluir visitar os membros novos e antigos. Todo mundo na terra precisa de atenção. Eles querem ser reconhecidos; eles querem ser amados.",
        "options": [
          "A. Verdadeiro",
          "B. Falso"
        ]
      },
      {
        "id": "q_14",
        "title": "14) O acompanhamento é uma parte vital do sistema celular. Envolve a conversão, o amadurecimento e a multiplicação dos frutos da evangelização",
        "options": [
          "A. Falso",
          "B. Vedadeiro"
        ]
      },
      {
        "id": "q_15",
        "title": "15) O que é compromisso?",
        "options": [
          "A. É quando você tem celular sempre que quiser",
          "B. É quando alguém rejeita responsabilidades",
          "C. Compromisso \"significa confiar, colocar no commando."
        ]
      },
      {
        "id": "q_16",
        "title": "16) Qual escritura diz \"De acordo com o evangelho glorioso do Deus bendito que foi confiado à minha confiança.\"",
        "options": [
          "A. Romanos 5:16",
          "B. 2 Timóteo 3: 3",
          "C. 1 Timóteo 1:11"
        ]
      },
      {
        "id": "q_17",
        "title": "17) Um líder de célula eficaz reconhece o seguinte:",
        "options": [
          "A. Eu fui considerado fiel",
          "B. Recebi uma responsabilidade ministerial",
          "C. O Evangelho foi entregue à minha confiança e estou comprometida com o Evangelho",
          "D. Eu fui habilitado",
          "E. Todas as opções acima"
        ]
      },
      {
        "id": "q_18",
        "title": "18) Que escritura diz: “Medita nestas coisas; dá-te totalmente a eles; para que o teu lucro apareça a todos. \"",
        "options": [
          "A. 1Timotio 4:15",
          "B. Romanos 4:12",
          "C. Tiago 2:12"
        ]
      },
      {
        "id": "q_19",
        "title": "19) Uma das características de um líder de célula eficaz é que ele é:",
        "options": [
          "A. Cheio de orgulho",
          "B. Apaixonado",
          "C. preguiçoso"
        ]
      },
      {
        "id": "q_20",
        "title": "20) Como líder de célula, você deve ter compromisso pessoal com a mensagem do evangelho e com a mensagem que Deus nos deu como ministério porque: 13) Como líder de célula, você deve ter compromisso pessoal com a mensagem do evangelho e com a mensagem que Deus nos deu como ministério porque:",
        "options": [
          "A. Você deve viver a mensagem",
          "B. Deus está confiando em você com mensagem",
          "C. Você não pode abençoar pelo que você não foi abençoado .",
          "D. Todas as opções acima"
        ]
      }
    ]
  },
  {
    "key": "fase_2_aula_1",
    "scoreField": "fase_2_aula_1",
    "phase": 2,
    "lesson": 1,
    "titlePt": "Exame Fase 2 — Aula 1",
    "titleEn": "Phase 2 Exam — Lesson 1",
    "originalTitle": "EXAME FASE 2- AULA 1",
    "description": "2026  - TRIMESTRE 3",
    "questions": [
      {
        "id": "q_1",
        "title": "1.Um verdadeiro líder sabe como (....1....) os seus membros de célula e a sua força de trabalho através de um processo de (....2....), e apoiá-los até que cresçam como ele, liderando de uma forma mais (....3....).",
        "options": [
          "A. Orientar, aprendizagem, eficaz",
          "B. Convencer, disciplina, facil",
          "C. Manipular, treinamento, rapido"
        ]
      },
      {
        "id": "q_2",
        "title": "2. Qual das seguintes é verdadeira",
        "options": [
          "A. Discípulos são pessoas que foram disciplinadas no seu modo de pensar e carácter.",
          "B. Discípulos são pessoas que receberam uma convicção definitiva da mente e do coração",
          "C. Discípulos são pessoas que têm doutrinas definitivas nas quais acreditam e aceitaram viver",
          "D. Todas acima"
        ]
      },
      {
        "id": "q_3",
        "title": "3. Qual das seguintes é verdadeira sobre convicções",
        "options": [
          "A. As convicções são coisas que veio a aceitar e a acreditar",
          "B. As convicções são coisas pelas quãis alguem estaria disposto a morrer",
          "C. Apenas um homem ou uma mulher de convicções pode fazer uma verdadeira mudança neste mundo, os outros apenas seguem",
          "D. A&B",
          "E. B&C",
          "F. A, B & C"
        ]
      },
      {
        "id": "q_4",
        "title": "4. O que diz Lucas 1:1",
        "options": [
          "A. Na medida em que muitos tomaram em mãos uma declaração das coisas em que mais seguramente se acredita entre nós",
          "B.  Todo aquele que quiser ser meu seguidor e não odiar o seu próprio pai, mãe, esposa, filhos, irmãos ou irmãs e a sua própria vida, não pode ser meu discípulo.",
          "C. Pois para este fim também escrevi, para poder conhecer a vossa prova, se sois obediente em todas as coisas."
        ]
      },
      {
        "id": "q_5",
        "title": "5. O que é correcto sobre a oração e o espiritual",
        "options": [
          "A. Não pode ser um líder que tenha medo de demónios e que não compreenda a perspectiva da vida das pessoas",
          "B. Nós ministramos aos espíritos e à carne, se você não souber como proferir palavras que cheguem aos espíritos das pessoas e que lhes faz sentir confortavel, você não não será bem sucedido como líder",
          "C. Todas acima"
        ]
      },
      {
        "id": "q_6",
        "title": "6. O que diz 2 Timoteo 4:2",
        "options": [
          "A. Não mude com as estações",
          "B. Seja um exemplo de coragem moral",
          "C. Seja coerente com a sua doutrina e princípios de vida e use-a como padrão para ensinar aos outros",
          "D. Todos acima"
        ]
      },
      {
        "id": "q_7",
        "title": "7. O que significa ter coragem moral?",
        "options": [
          "A. Saber permanecer calado na oposição",
          "B. Convencer os outros da sua opinião",
          "C. Mantém a sua confissão e carácter perante a oposição"
        ]
      },
      {
        "id": "q_8",
        "title": "8. Porque é que seguimos os padrões estabelecidos pelo nosso ministério?",
        "options": [
          "A. Porque foram comprovados",
          "B. Porque são fáceis de seguir",
          "C. Ambos"
        ]
      },
      {
        "id": "q_9",
        "title": "9. Quais dos seguintes são verdadeiros?",
        "options": [
          "A. Não se queixe da estrutura do ministério, apenas a siga",
          "C. Não seja rápido a criticar alguém que o lidere, ele pode estar a ver muito mais do que você vê",
          "D. Todos acima"
        ]
      },
      {
        "id": "q_10",
        "title": "10. O seguinte é Verdadeiro ou Falso?\n“Não pregue uma doutrina estranha, seja um mestre em fazer o que lhe foi cometido, seja um mestre em amplificar as coisas que lhe foram cometidas”",
        "options": [
          "A. Verdadeiro",
          "B. Falso"
        ]
      }
    ]
  },
  {
    "key": "fase_2_aula_2",
    "scoreField": "fase_2_aula_2",
    "phase": 2,
    "lesson": 2,
    "titlePt": "Exame Fase 2 — Aula 2",
    "titleEn": "Phase 2 Exam — Lesson 2",
    "originalTitle": "EXAME FASE 2- AULA 2",
    "description": "ALEC 2026- Trimestre 3",
    "questions": [
      {
        "id": "q_1",
        "title": "1. O que diz Proverbios 24:6",
        "options": [
          "A. Onde não há conselho os projetos saem vãos, mas, com a multidão de conselheiros, se confirmarão",
          "B. Porque, por sábio conselho, farás a tua guerra; e em multidão de conselheiros há segurança.",
          "C. O caminho do tolo é reto aos seus olhos, mas o que dá ouvidos ao conselho é sábio"
        ]
      },
      {
        "id": "q_2",
        "title": "2. O que significa a palavra conselheiros no verso acima?",
        "options": [
          "A. líderes estratégicos",
          "B. Profissionais",
          "C. Líderes Espirituais (Pastores e Diáconos)"
        ]
      },
      {
        "id": "q_3",
        "title": "3. O que começou primeiro no nosso ministerio?",
        "options": [
          "A. Rapsodia de Realidades",
          "B. O Ministerio da igreja Embaixada de Cristo",
          "C. O ministério do campus"
        ]
      },
      {
        "id": "q_4",
        "title": "4. O que é Loveworld?",
        "options": [
          "A. o reino, o alcance e a influência do ministério do nosso homem de Deus Pastor Chris",
          "B. As estruturas que a mensagem produziu",
          "C. uma estratégia divina de Deus para utilizar os Seus recursos eternos para cumprir o Seu propósito na terra",
          "D. B & C",
          "E. A, B & C"
        ]
      },
      {
        "id": "q_5",
        "title": "5.Em relação ao Domínio, o que disse Deus ao Pastor Chris?",
        "options": [
          "A. O nosso mandato é que temos de ser ouvidos e a nossa mensagem tem de sair",
          "B. Somos chamados a liderar e não a vir de trás",
          "C. Ser muito poderoso, importante e bem sucedido deve ser parte do nosso carácter e pensamento",
          "D. Todos acima"
        ]
      },
      {
        "id": "q_6",
        "title": "6. Porque é  preciso imbuir-se e encarnar a ideologia do nosso ministerio?",
        "options": [
          "A. Porque, como em 1 Coríntios 11:1; devemos ser imitadores do Pastor Chris",
          "B. Para me tornar um lider melhor na sociedade",
          "C. Porque é esta ideologia que liberta a graça que Deus colocou sobre nós, que traz o successo",
          "D. Todos acima"
        ]
      },
      {
        "id": "q_7",
        "title": "7. Quais são as três forças motrizes do nosso ministério",
        "options": [
          "A. Excepcionalismo do  Loveworld, Expansionismo do Loveworld, Perfeccionismo do Loveworld",
          "B. Altruísmo do Loveworld, Excepcionalismo do  Loveworld, Perfeccionismo do Loveworld",
          "C. Expansionismo do Loveworld, Profissionalismo do Loveworld, Excepcionalismo do  Loveworld"
        ]
      },
      {
        "id": "q_8",
        "title": "8. O que é importante no que diz respeito à relevância?",
        "options": [
          "A. Deves ter a consciência que és necessário e vital para o propósito da visão, portanto procura sempre tornar-te relevante",
          "B. Onde está agora é a sua oportunidade de ser relevante e demonstrar a sua singularidade",
          "C. És responsável perante o ministério por produzir não apenas o que queres mas o que é esperado de ti",
          "D. Todos acima"
        ]
      },
      {
        "id": "q_9",
        "title": "9. O que é importante no que diz respeito estratégia?",
        "options": [
          "A. Deve haver apetite para o Sucesso",
          "B. Ter consciência da necessidade dos que o rodeiam",
          "C. Analisar o que pode ser feito para satisfazer a necessidade",
          "D. B & C",
          "E. A & C",
          "F. A, B & C"
        ]
      },
      {
        "id": "q_10",
        "title": "10. Quais das estruturas abaixo são as estruturas que a nossa mensagem produziu",
        "options": [
          "A. As Igrejas, O ministério do campus, as células",
          "B. A escola de cura, Rapsódia das realidades, escolas sob a missão do interior da cidade",
          "C. organizações como empresas, bancos, hospitais",
          "D. A & B",
          "E. A & C",
          "F. A, B & C"
        ]
      }
    ]
  },
  {
    "key": "fase_2_aula_3",
    "scoreField": "fase_2_aula_3",
    "phase": 2,
    "lesson": 3,
    "titlePt": "Exame Fase 2 — Aula 3",
    "titleEn": "Phase 2 Exam — Lesson 3",
    "originalTitle": "EXAME FASE 2- AULA 3",
    "description": "ALEC 2026 SEMESTRE 3",
    "questions": [
      {
        "id": "q_1",
        "title": "1. O que é Carácter?",
        "options": [
          "A. O carácter é o que o define e é imutável a seu respeito.",
          "B. É um compromisso com um conjunto de valores sem concessões e a revelação de quem é.",
          "C. O carácter é uma disciplina auto-imposta e convicções morais.",
          "D. Todos acima"
        ]
      },
      {
        "id": "q_2",
        "title": "2. Qual das seguintes afirmações é verdadeira em relação a Caracter?",
        "options": [
          "A. O seu futuro depende do seu carácter e não dos seus dons, do seu trabalho, ou do seu carisma.",
          "B. O teu carácter é o que protege a missão e o propósito que Deus te dá",
          "C. A & B"
        ]
      },
      {
        "id": "q_3",
        "title": "3. Hebreus 12:14 “Seguir a paz com todos os homens, e a santidade, sem a qual nenhum homem poderá ver o Senhor”\nO que significa Santidade na escritura acima?",
        "options": [
          "A. Ter um espírito que raciocina",
          "B. Cuidar do seu corpo e não deixar que nada o contamine",
          "C. Viver uma vida separada e santificada por causa de um propósito"
        ]
      },
      {
        "id": "q_4",
        "title": "4. Se falhar nos princípios espirituais a consequência será física",
        "options": [
          "A. Verdadeiro",
          "B. Falso"
        ]
      },
      {
        "id": "q_5",
        "title": "5. Tendo em conta Efésios 6:4, qual das seguintes afirmações é correcta?",
        "options": [
          "A. deixe o seu carácter proteger as suas palavras, para que as suas palavras continuem a ser valorizadas",
          "B. Não se deixem atrair pelo carisma, mas sim pelo carácter",
          "C. Não se pode ensinar algo ao membro da célula e depois vive-se uma vida diferente porque, exaspera-os",
          "D. Todos acima"
        ]
      },
      {
        "id": "q_6",
        "title": "6. O que significa “herdar o reino”?",
        "options": [
          "A. Experimentar a vida e a graça do reino",
          "B. Ir para o céu quando deixar este mundo",
          "C. Ser feito à imagem e semelhança de Deus"
        ]
      },
      {
        "id": "q_7",
        "title": "7. Qual das seguintes é verdadeira?",
        "options": [
          "A. A primeira coisa que Deus deu ao homem foi imagem",
          "B. a sua verdadeira imagem é o seu carácter",
          "C. A & B"
        ]
      },
      {
        "id": "q_8",
        "title": "8. Preenche os espaços  “O ..(1).. precede o ..(2).., ou então o ..(3).. destruirá aquele que não tem ..(4)..”",
        "options": [
          "A. Tempo, carácter, Poder, carácter",
          "B. Hábito, carácter, tempo, carácter",
          "C. Carácter, Poder, Poder, carácter"
        ]
      },
      {
        "id": "q_9",
        "title": "9. O hábito que tens é porque esse pensamento prevalece na tua mente. Se mantiveres a tua mente ocupada com outros conceitos o hábito acabará por morrer, só precisas de destruir da tua mente aquela coisa que te está a dar um mau hábito. Todo o hábito pode ser parado.",
        "options": [
          "A. Verdadeiro",
          "B. Falso"
        ]
      },
      {
        "id": "q_10",
        "title": "10. Quais são as três coisas que manifestam o carácter?.",
        "options": [
          "A. Accesso ao prazer sexual, dinheiro, Poder",
          "B. Dinheiro, seguidores, accesso ao prazer sexual",
          "C. Poder, a sua expressão, dinheiro"
        ]
      }
    ]
  }
];

  // Verified answer keys supplied by ALEC leadership for the Phase 1 and 2 lessons.
  // Values are option letters; they are resolved to the matching catalog option
  // so public exam forms and the existing answer-key editor use one format.
  const DEFAULT_ANSWER_KEY_LETTERS = Object.freeze({
    fase_1_aula_1: ["D", "A", "B", "B", "C", "B", "A", "B", "C", "A", "D", "B", "A", "B", "D", "C", "B", "C", "C", "A"],
    // The supplied key marks question 9 as "S"; the exam's matching option is A (verdadeiro).
    fase_1_aula_2: ["B", "C", "A", "D", "A", "A", "D", "A", "A", "B", "D", "A", "A", "A", "A", "A", "C", "E", "A", "B"],
    fase_1_aula_3: ["A", "B", "A", "A", "D", "B", "B", "C", "A", "A", "A", "D", "B", "B", "A", "A", "A", "C", "B", "C"],
    fase_1_aula_4: ["A", "D", "C", "B", "C", "E", "D", "C", "A", "A", "B", "A", "A", "B", "C", "A", "E", "A", "B", "D"],
    fase_2_aula_1: ["A", "D", "F", "A", "A", "D", "C", "A", "D", "A"],
    fase_2_aula_2: ["B", "A", "C", "E", "D", "C", "A", "D", "F", "F"],
    fase_2_aula_3: ["D", "C", "C", "A", "D", "A", "C", "C", "A", "A"]
  });

  function getDefaultAnswerKeyMap(examKey) {
    const exam = ALEC_EXAMS_CATALOG.find((item) => item.key === examKey);
    const letters = DEFAULT_ANSWER_KEY_LETTERS[examKey];
    if (!exam || !Array.isArray(letters)) return {};
    return Object.fromEntries(exam.questions.map((question, index) => {
      const letter = letters[index];
      const option = question.options.find((item) => new RegExp(`^\\s*${letter}[.)]`, "i").test(item));
      return option ? [question.id, option] : null;
    }).filter(Boolean));
  }

  const DEFAULT_CHURCH_LIST = [
    "E.C. Maputo Central - Sede",
    "E.C. Matola",
    "E.C. Matola 700",
    "E.C. Matola 2",
    "E.C. Khongolote",
    "E.C. Choupal",
    "E.C. Beira",
    "E.C. Mahlazine",
    "E.C. Soveste",
    "E.C. Tete",
    "E.C. Maxaquene",
    "E.C. Nampula",
    "E.C. Inhambane",
    "E.C. Lichinga",
    "E.C. Xai-Xai",
    "E.C. Chimoio",
    "E.C. Machava 1",
    "E.C. Matendene",
    "E.C. Manga",
    "E.C. Zona Verde",
    "E.C. Chamanculo",
    "E.C. Dondo",
    "E.C. Manhiça"
  ];

  function esc(v) {
    return String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normText(v) {
    return String(v || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function getLang() {
    return (typeof window.lang !== "undefined" ? window.lang : "pt") === "en" ? "en" : "pt";
  }

  function getPortalBaseUrl() {
    try {
      return `${window.location.origin}${window.location.pathname}`;
    } catch (_) {
      return "https://portal.embaixadadecristo.org/";
    }
  }

  function getRegistrationPublicUrl() {
    return `${getPortalBaseUrl()}#alec-register`;
  }

  function getExamPublicUrl(examKey) {
    return `${getPortalBaseUrl()}#alec-exam/${encodeURIComponent(examKey)}`;
  }

  function getChurchesOptions() {
    const fromState = Array.isArray(window.state?.churches) && window.state.churches.length
      ? window.state.churches.map((c) => ({ id: c.id || c.church_id || c.church_name, name: c.church_name || c.public_name || c.name }))
      : DEFAULT_CHURCH_LIST.map((name) => ({ id: name, name }));
    return fromState.filter((c) => c.name);
  }

  function getAnswerKeysStore() {
    try {
      const fromState = window.state?.cellLeadership?.alecAnswerKeys;
      const raw = localStorage.getItem(ANSWER_KEYS_STORAGE);
      const fromLocal = raw ? JSON.parse(raw) : {};
      const saved = { ...(fromLocal && typeof fromLocal === "object" ? fromLocal : {}), ...(fromState && typeof fromState === "object" ? fromState : {}) };
      const merged = { ...saved };
      Object.keys(DEFAULT_ANSWER_KEY_LETTERS).forEach((examKey) => {
        // Built-in keys fill missing questions, while an authorized ALEC manager
        // may still correct or extend a key through the existing editor.
        merged[examKey] = { ...getDefaultAnswerKeyMap(examKey), ...(saved[examKey] || {}) };
      });
      return merged;
    } catch (_) {
      return Object.fromEntries(Object.keys(DEFAULT_ANSWER_KEY_LETTERS).map((examKey) => [examKey, getDefaultAnswerKeyMap(examKey)]));
    }
  }

  function getSupabaseClient() {
    return window.CESupabase?.getSupabaseFoundationClient?.() || window.CESupabase?.getSupabaseAuthClient?.() || null;
  }

  function isUuidStr(val) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(val || "").trim());
  }

  async function syncAlecExamSettingsToSupabase(examKey) {
    const sb = getSupabaseClient();
    if (!sb || !examKey) return false;
    try {
      const unlocked = isAlecExamUnlocked(examKey);
      const answerKey = getAnswerKeysStore()[examKey] || {};
      const updatedBy = window.activeUser?.email || window.activeUser?.name || "ALEC Manager";
      const { error } = await sb.from("alec_exam_settings").upsert({
        exam_key: examKey,
        is_unlocked: unlocked,
        answer_key: answerKey,
        updated_by: updatedBy,
        updated_at: new Date().toISOString()
      }, { onConflict: "exam_key" });
      if (error) console.warn("[ALEC DB] alec_exam_settings upsert warning:", error.message);
      return !error;
    } catch (err) {
      console.warn("[ALEC DB] alec_exam_settings sync skipped:", err);
      return false;
    }
  }

  async function syncAlecRegistrationToSupabase(rec) {
    const sb = getSupabaseClient();
    if (!sb || !rec) return null;
    try {
      const payload = {
        church_id: isUuidStr(rec.church_id) ? rec.church_id : null,
        church_name: rec.church_name || null,
        member_id: isUuidStr(rec.member_id) ? rec.member_id : null,
        user_id: isUuidStr(rec.user_id) ? rec.user_id : null,
        tratamento: rec.tratamento || null,
        email: rec.email ? String(rec.email).trim().toLowerCase() : null,
        nome_completo: rec.nome_completo || "Candidato ALEC",
        contacto: rec.contacto || null,
        cell_group_id: rec.cell_group_id || null,
        cell_group_name: rec.cell_group_name || null,
        cell_id: rec.cell_id || null,
        celula: rec.celula || null,
        nome_do_lider_de_celula: rec.nome_do_lider_de_celula || null,
        avatar_url: rec.avatar_url || null,
        fez_escola_de_fundacao: Boolean(rec.fez_escola_de_fundacao),
        foundation_status: rec.foundation_status || null,
        baptized: Boolean(rec.baptized),
        is_partner: Boolean(rec.is_partner),
        is_tither: Boolean(rec.is_tither),
        e_lider: Boolean(rec.e_lider),
        motivo_de_fazer_alec: rec.motivo_de_fazer_alec || null,
        estado: rec.estado || "Em Formação",
        metadata: {
          submitted_from: rec.submitted_from || "public_alec_link",
          motivo_de_fazer_alec: rec.motivo_de_fazer_alec || ""
        },
        updated_at: new Date().toISOString()
      };
      if (isUuidStr(rec.id)) payload.id = rec.id;
      const { data, error } = await sb.from("alec_registrations").upsert(payload, { onConflict: "id" }).select().single();
      if (!error && data?.id) {
        rec.id = data.id;
        return data;
      }
      if (error) console.warn("[ALEC DB] alec_registrations upsert warning:", error.message);
      return null;
    } catch (err) {
      console.warn("[ALEC DB] alec_registrations sync skipped:", err);
      return null;
    }
  }

  async function syncAlecScoreToSupabase(scoreRow) {
    const sb = getSupabaseClient();
    if (!sb || !scoreRow) return null;
    try {
      const payload = {
        church_id: isUuidStr(scoreRow.church_id) ? scoreRow.church_id : null,
        church_name: scoreRow.church_name || null,
        registration_id: isUuidStr(scoreRow.registration_id) ? scoreRow.registration_id : null,
        member_id: isUuidStr(scoreRow.member_id) ? scoreRow.member_id : null,
        user_id: isUuidStr(scoreRow.user_id) ? scoreRow.user_id : null,
        email: scoreRow.email ? String(scoreRow.email).trim().toLowerCase() : null,
        tratamento: scoreRow.tratamento || null,
        cell_group_name: scoreRow.cell_group_name || null,
        nome_completo: scoreRow.nome_completo || "Estudante ALEC",
        contacto: scoreRow.contacto || null,
        celula: scoreRow.celula || null,
        fase_1_aula_1: Number(scoreRow.fase_1_aula_1 || 0),
        fase_1_aula_2: Number(scoreRow.fase_1_aula_2 || 0),
        fase_1_aula_3: Number(scoreRow.fase_1_aula_3 || 0),
        fase_1_aula_4: Number(scoreRow.fase_1_aula_4 || 0),
        fase_2_aula_1: Number(scoreRow.fase_2_aula_1 || 0),
        fase_2_aula_2: Number(scoreRow.fase_2_aula_2 || 0),
        fase_2_aula_3: Number(scoreRow.fase_2_aula_3 || 0),
        terminou: Boolean(scoreRow.terminou),
        faixa_certificado_pago: Boolean(scoreRow.faixa_certificado_pago),
        certificado_emitido: Boolean(scoreRow.certificado_emitido),
        estado: scoreRow.estado || "Em Curso",
        updated_at: new Date().toISOString()
      };
      if (isUuidStr(scoreRow.id)) payload.id = scoreRow.id;
      const { data, error } = await sb.from("alec_scores").upsert(payload, { onConflict: "id" }).select().single();
      if (!error && data?.id) {
        scoreRow.id = data.id;
        return data;
      }
      if (error) console.warn("[ALEC DB] alec_scores upsert warning:", error.message);
      return null;
    } catch (err) {
      console.warn("[ALEC DB] alec_scores sync skipped:", err);
      return null;
    }
  }

  async function syncAlecExamSubmissionToSupabase(sub) {
    const sb = getSupabaseClient();
    if (!sb || !sub) return null;
    try {
      const payload = {
        exam_key: sub.exam_key,
        exam_title: sub.exam_title || null,
        score_field: sub.score_field || sub.exam_key,
        registration_id: isUuidStr(sub.registration_id) ? sub.registration_id : null,
        score_id: isUuidStr(sub.score_id) ? sub.score_id : null,
        user_id: isUuidStr(sub.user_id) ? sub.user_id : null,
        email: sub.email ? String(sub.email).trim().toLowerCase() : null,
        candidate_name: sub.candidate_name || "Candidato ALEC",
        contacto: sub.contacto || null,
        church_id: isUuidStr(sub.church_id) ? sub.church_id : null,
        church_name: sub.church_name || null,
        celula: sub.celula || null,
        score_pct: Number(sub.score_pct || 0),
        correct_count: Number(sub.correct_count || 0),
        graded_count: Number(sub.graded_count || 0),
        total_questions: Number(sub.total_questions || 0),
        has_answer_key: Boolean(sub.has_answer_key),
        answers: sub.answers || {},
        submitted_at: sub.submitted_at || new Date().toISOString()
      };
      const { data, error } = await sb.from("alec_exam_submissions").insert(payload).select().single();
      if (error) console.warn("[ALEC DB] alec_exam_submissions insert warning:", error.message);
      return !error ? data : null;
    } catch (err) {
      console.warn("[ALEC DB] alec_exam_submissions sync skipped:", err);
      return null;
    }
  }

  async function hydrateAlecFromSupabase() {
    const sb = getSupabaseClient();
    if (!sb) return { ok: false };
    try {
      const cl = ensureCellLeadershipArrays();
      const [settingsRes, regsRes, scoresRes, subsRes, retakesRes] = await Promise.allSettled([
        sb.from("alec_exam_settings").select("*"),
        sb.from("alec_registrations").select("*").order("created_at", { ascending: false }).limit(500),
        sb.from("alec_scores").select("*").order("created_at", { ascending: false }).limit(500),
        sb.from("alec_exam_submissions").select("*").order("submitted_at", { ascending: false }).limit(300),
        sb.from("alec_retake_requests").select("*").order("requested_at", { ascending: false }).limit(300)
      ]);

      if (settingsRes.status === "fulfilled" && !settingsRes.value.error && Array.isArray(settingsRes.value.data)) {
        const unlockedMap = {};
        const keysMap = {};
        settingsRes.value.data.forEach((row) => {
          if (row.exam_key) {
            unlockedMap[row.exam_key] = Boolean(row.is_unlocked);
            if (row.answer_key && typeof row.answer_key === "object") keysMap[row.exam_key] = row.answer_key;
          }
        });
        if (Object.keys(unlockedMap).length) {
          cl.alecUnlockedExams = { ...(cl.alecUnlockedExams || {}), ...unlockedMap };
          try { localStorage.setItem(UNLOCKED_EXAMS_STORAGE, JSON.stringify(cl.alecUnlockedExams)); } catch (_) {}
        }
        if (Object.keys(keysMap).length) {
          cl.alecAnswerKeys = { ...(cl.alecAnswerKeys || {}), ...keysMap };
          try { localStorage.setItem(ANSWER_KEYS_STORAGE, JSON.stringify(cl.alecAnswerKeys)); } catch (_) {}
        }
      }

      const deletedIds = getDeletedAlecIds();
      const isUuid = (v) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v || ""));

      if (regsRes.status === "fulfilled" && !regsRes.value.error && Array.isArray(regsRes.value.data)) {
        const dbRows = regsRes.value.data.filter((r) => !deletedIds.has(String(r.id)));
        const dbIds = new Set(dbRows.map((r) => String(r.id)));
        const localOnly = cl.alecRegistrations.filter((r) => !dbIds.has(String(r.id)) && !deletedIds.has(String(r.id)) && !isUuid(r.id));
        cl.alecRegistrations = [...dbRows, ...localOnly];
      }

      if (scoresRes.status === "fulfilled" && !scoresRes.value.error && Array.isArray(scoresRes.value.data)) {
        const dbRows = scoresRes.value.data.filter((s) => !deletedIds.has(String(s.id)));
        const dbIds = new Set(dbRows.map((s) => String(s.id)));
        const localOnly = cl.alecScores.filter((s) => !dbIds.has(String(s.id)) && !deletedIds.has(String(s.id)) && !isUuid(s.id));
        cl.alecScores = [...dbRows, ...localOnly];
      }

      if (subsRes.status === "fulfilled" && !subsRes.value.error && Array.isArray(subsRes.value.data) && subsRes.value.data.length) {
        try { localStorage.setItem(SUBMISSIONS_STORAGE, JSON.stringify(subsRes.value.data)); } catch (_) {}
      }

      if (retakesRes.status === "fulfilled" && !retakesRes.value.error && Array.isArray(retakesRes.value.data)) {
        cl.alecRetakeRequests = retakesRes.value.data;
        try { localStorage.setItem(RETAKE_REQUESTS_STORAGE, JSON.stringify(retakesRes.value.data)); } catch (_) {}
      }

      return { ok: true };
    } catch (err) {
      console.warn("[ALEC DB] hydrateAlecFromSupabase warning:", err);
      return { ok: false };
    }
  }

  function saveAnswerKeyForExam(examKey, keyMap) {
    const store = getAnswerKeysStore();
    store[examKey] = keyMap;
    try { localStorage.setItem(ANSWER_KEYS_STORAGE, JSON.stringify(store)); } catch (_) {}
    if (window.state) {
      window.state.cellLeadership = window.state.cellLeadership || {};
      window.state.cellLeadership.alecAnswerKeys = store;
      if (typeof window.saveState === "function") window.saveState(`ALEC answer key updated (${examKey})`);
    }
    void syncAlecExamSettingsToSupabase(examKey);
  }

  function loadExamSubmissions() {
    try {
      const raw = localStorage.getItem(SUBMISSIONS_STORAGE);
      return raw ? JSON.parse(raw) : [];
    } catch (_) {
      return [];
    }
  }

  function saveExamSubmission(sub) {
    const list = loadExamSubmissions();
    list.unshift(sub);
    try { localStorage.setItem(SUBMISSIONS_STORAGE, JSON.stringify(list.slice(0, 500))); } catch (_) {}
  }

  function ensureCellLeadershipArrays() {
    if (!window.state) window.state = {};
    if (!window.state.cellLeadership) window.state.cellLeadership = {};
    if (!Array.isArray(window.state.cellLeadership.alecRegistrations)) window.state.cellLeadership.alecRegistrations = [];
    if (!Array.isArray(window.state.cellLeadership.alecScores)) window.state.cellLeadership.alecScores = [];
    return window.state.cellLeadership;
  }

  const TREATMENT_OPTIONS = [
    { value: "Irmão", pt: "Irmão", en: "Brother" },
    { value: "Irmã", pt: "Irmã", en: "Sister" },
    { value: "Diácono", pt: "Diácono", en: "Deacon" },
    { value: "Diaconisa", pt: "Diaconisa", en: "Deaconess" },
    { value: "Pastor", pt: "Pastor", en: "Pastor" },
    { value: "Pastora", pt: "Pastora", en: "Pastor (Female)" },
    { value: "Evangelista", pt: "Evangelista", en: "Evangelist" },
    { value: "Coordenador", pt: "Coordenador", en: "Coordinator (M)" },
    { value: "Coordenadora", pt: "Coordenadora", en: "Coordinator (F)" },
    { value: "Sr.", pt: "Sr.", en: "Mr." },
    { value: "Sra.", pt: "Sra.", en: "Mrs." }
  ];

  function normalizeTreatmentValue(raw = "") {
    const clean = String(raw || "").trim();
    if (!clean) return "";
    const map = {
      brother: "Irmão", bro: "Irmão", irmao: "Irmão", "irmão": "Irmão",
      sister: "Irmã", sis: "Irmã", irma: "Irmã", "irmã": "Irmã",
      deacon: "Diácono", diacono: "Diácono", "diácono": "Diácono",
      deaconess: "Diaconisa", diaconisa: "Diaconisa",
      pastor: "Pastor", pastora: "Pastora",
      evangelist: "Evangelista", evangelista: "Evangelista",
      coordenador: "Coordenador", coordenadora: "Coordenadora",
      mr: "Sr.", "mr.": "Sr.", sr: "Sr.", "sr.": "Sr.",
      mrs: "Sra.", "mrs.": "Sra.", sra: "Sra.", "sra.": "Sra."
    };
    return map[clean.toLowerCase()] || clean;
  }

  function getCellGroupsByChurch(churchId = "") {
    const raw = (typeof window.CECellOptions?.groups === "function" && churchId)
      ? window.CECellOptions.groups(churchId)
      : (Array.isArray(window.state?.cellGroups) ? window.state.cellGroups : []);
    const list = (Array.isArray(raw) ? raw : []).filter((g) => {
      if (!churchId) return true;
      return String(g.church_id || g.igreja_id || "") === String(churchId);
    });
    return list.map((g) => ({
      id: String(g.id || g.group_id || g.name || ""),
      name: String(g.group_name || g.name || g.nome || "").trim(),
      church_id: String(g.church_id || "")
    })).filter((g) => g.name);
  }

  function getCellsByGroupOrChurch(churchId = "", groupId = "") {
    let raw = [];
    if (groupId && typeof window.CECellOptions?.cells === "function") {
      raw = window.CECellOptions.cells(groupId) || [];
    } else if (Array.isArray(window.state?.cells)) {
      raw = window.state.cells.filter((c) => {
        if (groupId && String(c.cell_group_id || c.group_id || "") !== String(groupId)) return false;
        if (churchId && String(c.church_id || "") !== String(churchId)) return false;
        return true;
      });
    }
    return (Array.isArray(raw) ? raw : []).map((c) => ({
      id: String(c.id || c.cell_id || c.cell_name || c.name || ""),
      name: String(c.cell_name || c.name || c.nome || "").trim(),
      cell_group_id: String(c.cell_group_id || c.group_id || ""),
      church_id: String(c.church_id || ""),
      leader_name: String(c.leader_name || c.cell_leader_name || c.lider || "").trim()
    })).filter((c) => c.name);
  }

  function compressAlecAvatarFile(file) {
    return new Promise((resolve, reject) => {
      if (!file) return reject(new Error("No file"));
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Read error"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Image error"));
        img.onload = () => {
          const size = 256;
          const canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext("2d");
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
          resolve(canvas.toDataURL("image/jpeg", 0.82));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function resolveMemberStewardshipProfile(query = {}) {
    const isPt = getLang() === "pt";
    const qId = String(query.member_id || query.user_id || query.id || "").trim();
    const qEmail = String(query.email || "").trim().toLowerCase();
    const qPhone = String(query.contacto || query.phone || "").replace(/\D/g, "");
    const qName = normText(query.nome_completo || query.full_name || query.name || "");
    const qNameBare = normText(String(query.nome_completo || query.full_name || query.name || "").replace(/^(pastor|pastora|di[aá]cono|diaconisa|irm[aã]o?|brother|sister|coordenador[a]?|evangelista|sr\.?|sra\.?)\s+/i, ""));

    const matchesPerson = (rec) => {
      if (!rec) return false;
      if (qId && (String(rec.id || "") === qId || String(rec.member_id || "") === qId || String(rec.user_id || "") === qId)) return true;
      const rName = normText(rec.full_name || rec.nome_completo || rec.name || rec.nome || rec.member_name || rec.partner_name || rec.dador || "");
      const rNameBare = normText(String(rec.full_name || rec.nome_completo || rec.name || rec.nome || rec.member_name || rec.partner_name || rec.dador || "").replace(/^(pastor|pastora|di[aá]cono|diaconisa|irm[aã]o?|brother|sister|coordenador[a]?|evangelista|sr\.?|sra\.?)\s+/i, ""));
      if (qNameBare && qNameBare.length >= 3 && rNameBare) {
        const qTokens = qNameBare.split(/\s+/).filter((t) => t.length >= 3);
        const rTokens = rNameBare.split(/\s+/).filter((t) => t.length >= 3);
        const sharesToken = qTokens.some((t) => rTokens.includes(t));
        if (!sharesToken) return false;
      }
      const rEmail = String(rec.email || "").trim().toLowerCase();
      if (qEmail && rEmail && qEmail === rEmail) return true;
      const rPhone = String(rec.phone || rec.telefone || rec.contacto || rec.whatsapp || "").replace(/\D/g, "");
      if (qPhone && rPhone && qPhone.length >= 7 && rPhone.endsWith(qPhone.slice(-8))) return true;
      if (rName && ((qName && rName === qName) || (qNameBare && qNameBare.length >= 5 && rName.includes(qNameBare)))) return true;
      return false;
    };

    const membersList = Array.isArray(window.state?.members) ? window.state.members : [];
    const matchedMember = query._memberObj || membersList.find(matchesPerson) || null;

    const fsList = Array.isArray(window.state?.foundationStudents)
      ? window.state.foundationStudents
      : (Array.isArray(window.state?.foundationSchool?.students) ? window.state.foundationSchool.students : []);
    const fsRec = fsList.find(matchesPerson) || null;
    const memberFsRaw = String(matchedMember?.foundation_school_status || matchedMember?.escola_de_fundacao || "").toLowerCase();
    let foundationCompleted = false;
    let foundationLabel = isPt ? "Não Confirmado" : "Not Confirmed";
    if (fsRec && (fsRec.terminou || fsRec.graduado || fsRec.certificado_emitido || /conclu|graduad|complet/i.test(String(fsRec.status || "")))) {
      foundationCompleted = true;
      foundationLabel = isPt ? "Graduado" : "Graduated";
    } else if (/conclu|graduad|sim|yes|complet/i.test(memberFsRaw) || matchedMember?.foundation_school_completed === true) {
      foundationCompleted = true;
      foundationLabel = isPt ? "Graduado" : "Graduated";
    } else if (fsRec || /curso|progress|activ|inscrit/i.test(memberFsRaw)) {
      foundationLabel = isPt ? "Em Curso" : "In Progress";
    }

    const baptisms = Array.isArray(window.state?.sacraments?.baptisms) ? window.state.sacraments.baptisms : [];
    const baptismRec = baptisms.find(matchesPerson) || null;
    const memberBapRaw = String(matchedMember?.baptized ?? matchedMember?.is_baptized ?? matchedMember?.batizado ?? "").toLowerCase();
    const isBaptized = Boolean(baptismRec || matchedMember?.baptized === true || matchedMember?.is_baptized === true || ["yes", "sim", "true", "baptized", "baptizado", "batizado"].includes(memberBapRaw));
    const baptismLabel = isBaptized ? (isPt ? "Sim" : "Yes") : (isPt ? "Não Confirmado" : "Not Confirmed");

    const allFinance = Array.isArray(window.state?.finance) ? window.state.finance : [];
    const myFinance = allFinance.filter(matchesPerson);
    const myTithes = myFinance.filter((f) => /d[ií]zimo|tithe/i.test(`${f.categoria_da_contribuicao || ""} ${f.category || ""} ${f.descricao || ""}`));
    const isTither = Boolean(myTithes.length > 0 || matchedMember?.is_tither === true || ["sim", "yes", "true"].includes(String(matchedMember?.dizimista || "").toLowerCase()));
    const tithingLabel = isTither ? (isPt ? "Sim" : "Yes") : (isPt ? "Não Confirmado" : "Not Confirmed");

    const rawPartnerships = [
      ...(Array.isArray(window.state?.partnership) ? window.state.partnership : []),
      ...(Array.isArray(window.state?.partnerships) ? window.state.partnerships : [])
    ].filter(matchesPerson);
    const myFinancePartnerships = myFinance.filter((f) => /parceria|partnership|rapsodia|healing|loveworld|vision builder|missoes|innercity|bible/i.test(`${f.categoria_da_contribuicao || ""} ${f.category || ""} ${f.partnership_arm || ""}`));
    const isPartner = Boolean(rawPartnerships.length > 0 || myFinancePartnerships.length > 0 || matchedMember?.is_partner === true || ["sim", "yes", "true"].includes(String(matchedMember?.parceiro || "").toLowerCase()));
    const partnershipLabel = isPartner ? (isPt ? "Sim" : "Yes") : (isPt ? "Não Confirmado" : "Not Confirmed");

    return {
      matchedMember,
      foundationCompleted,
      foundationLabel,
      isBaptized,
      baptismLabel,
      isPartner,
      partnershipLabel,
      isTither,
      tithingLabel
    };
  }

  function maskPhonePartial(rawPhone) {
    const str = String(rawPhone || "").trim();
    if (!str) return "";
    const digits = str.replace(/\D/g, "");
    if (digits.length <= 4) return "••••";
    const prefix = str.startsWith("+") ? str.slice(0, 4) : str.slice(0, 2);
    const tail = digits.slice(-3);
    return `${prefix}•••••${tail}`;
  }

  function maskEmailPartial(rawEmail) {
    const str = String(rawEmail || "").trim().toLowerCase();
    const atIdx = str.indexOf("@");
    if (atIdx <= 0) return "";
    const local = str.slice(0, atIdx);
    const domain = str.slice(atIdx + 1);
    const visible = local.slice(0, Math.min(2, local.length));
    return `${visible}•••@${domain}`;
  }

  function evaluatePasswordStrength(pwd, isPt = true) {
    const s = String(pwd || "");
    const rules = {
      len8: s.length >= 8,
      upper: /[A-Z]/.test(s),
      lower: /[a-z]/.test(s),
      number: /[0-9]/.test(s),
      symbol: /[^A-Za-z0-9]/.test(s)
    };
    const score = Object.values(rules).filter(Boolean).length;
    if (!s.length) {
      return { empty: true, score: 0, rules, level: "empty", pct: 0, color: "secondary", label: "", suggestion: "" };
    }
    const missing = [];
    if (!rules.upper) missing.push(isPt ? "maiúsculas (A–Z)" : "uppercase (A–Z)");
    if (!rules.lower) missing.push(isPt ? "minúsculas (a–z)" : "lowercase (a–z)");
    if (!rules.number) missing.push(isPt ? "número (0–9)" : "number (0–9)");
    if (!rules.symbol) missing.push(isPt ? "símbolo (!@#$)" : "symbol (!@#$)");
    if (!rules.len8) missing.push(isPt ? "mínimo 8 caracteres" : "at least 8 characters");

    if (score <= 2 || s.length < 6) {
      return {
        empty: false,
        score,
        rules,
        level: "weak",
        pct: 33,
        color: "danger",
        label: isPt ? "Fraca" : "Weak",
        suggestion: isPt
          ? `Palavra-passe fraca. Sugestão: adicione ${missing.join(", ")}.`
          : `Weak password. Suggestion: add ${missing.join(", ")}.`
      };
    }
    if (score < 5) {
      return {
        empty: false,
        score,
        rules,
        level: "moderate",
        pct: 68,
        color: "warning",
        label: isPt ? "Média" : "Moderate",
        suggestion: isPt
          ? `Razoável, mas pode ficar mais forte. Sugestão: adicione ${missing.join(", ")}.`
          : `Moderate, can be stronger. Suggestion: add ${missing.join(", ")}.`
      };
    }
    return {
      empty: false,
      score,
      rules,
      level: "strong",
      pct: 100,
      color: "success",
      label: isPt ? "Forte" : "Strong",
      suggestion: isPt ? "Excelente! Palavra-passe forte e segura." : "Great! Strong and secure password."
    };
  }

  function searchMembersForAlecAutocomplete(queryText) {
    const q = normText(queryText);
    const qDigits = String(queryText || "").replace(/\D/g, "");
    if (q.length < 2 && qDigits.length < 4) return [];
    const members = Array.isArray(window.state?.members) ? window.state.members : [];
    const results = [];
    for (let i = 0; i < members.length && results.length < 6; i++) {
      const m = members[i];
      const name = normText(m.full_name || m.name || m.nome || "");
      const phone = String(m.phone || m.telefone || m.contacto || m.whatsapp || "").replace(/\D/g, "");
      const email = String(m.email || "").toLowerCase();
      if ((q.length >= 2 && (name.includes(q) || email.includes(q))) || (qDigits.length >= 4 && phone.includes(qDigits))) {
        results.push(m);
      }
    }
    return results;
  }

  function closePublicAlecForm() {
    document.getElementById("publicCellReportView")?.classList.add("d-none");
    if (window.isUserAuthenticated && window.activeUser) {
      document.getElementById("loginView")?.classList.add("d-none");
      document.getElementById("appView")?.classList.remove("d-none");
      const target = isAlecStudentOnly(window.activeUser)
        ? "alecStudentPortal"
        : (window.activeRoute && window.activeRoute !== "login" ? window.activeRoute : "cellAlecRegistration");
      window.location.hash = "#" + target;
      if (typeof window.setRoute === "function") window.setRoute(target);
    } else {
      document.getElementById("appView")?.classList.add("d-none");
      document.getElementById("loginView")?.classList.remove("d-none");
      window.location.hash = "#login";
    }
  }

  const UNLOCKED_EXAMS_STORAGE = "ce_alec_unlocked_exams_v1";
  const RETAKE_REQUESTS_STORAGE = "ce_alec_retake_requests_v1";

  function getAlecUnlockedExams() {
    const defaults = {};
    ALEC_EXAMS_CATALOG.forEach((ex) => { defaults[ex.key] = true; });
    try {
      const fromState = window.state?.cellLeadership?.alecUnlockedExams;
      const fromLs = JSON.parse(localStorage.getItem(UNLOCKED_EXAMS_STORAGE) || "null");
      const merged = { ...defaults, ...(fromLs || {}), ...(fromState || {}) };
      // Ensure all 7 exams stay unlocked for all students
      ALEC_EXAMS_CATALOG.forEach((ex) => { merged[ex.key] = true; });
      if (window.state?.cellLeadership) window.state.cellLeadership.alecUnlockedExams = merged;
      return merged;
    } catch (_) {
      return { ...defaults };
    }
  }

  function isAlecExamUnlocked(examKey) {
    const map = getAlecUnlockedExams();
    return map[examKey] !== false;
  }

  function loadRetakeRequests() {
    const cl = ensureCellLeadershipArrays();
    if (Array.isArray(cl.alecRetakeRequests) && cl.alecRetakeRequests.length) return cl.alecRetakeRequests;
    try {
      const parsed = JSON.parse(localStorage.getItem(RETAKE_REQUESTS_STORAGE) || "[]");
      if (Array.isArray(parsed)) {
        cl.alecRetakeRequests = parsed;
        return parsed;
      }
    } catch (_) {}
    cl.alecRetakeRequests = [];
    return cl.alecRetakeRequests;
  }

  function saveRetakeRequestsLocal(list) {
    const cl = ensureCellLeadershipArrays();
    cl.alecRetakeRequests = Array.isArray(list) ? list : [];
    try { localStorage.setItem(RETAKE_REQUESTS_STORAGE, JSON.stringify(cl.alecRetakeRequests)); } catch (_) {}
  }

  function canApproveAlecRetake(user, req = null) {
    if (!user) return false;
    const role = String(user.role || user.role_name || "").trim().toLowerCase();
    const email = String(user.email || "").trim().toLowerCase();
    const perms = Array.isArray(user.department_permissions) ? user.department_permissions.map((p) => String(p || "").toLowerCase()) : [];

    // Explicitly exclude pure ALEC Student roles
    if (isAlecStudentOnly(user) || /alec[\s_-]*student|estudante[\s_-]*alec/i.test(role)) {
      return false;
    }

    const isAlecHeadRole = /alec[\s_-]*(manager|head|coord|director|lead)|coordenador[a]?\s*alec|head\s*(de\s*)?alec/i.test(role);

    const isGlobalApprover =
      ["super admin", "main pastor", "group pastor", "national admin", "administrator", "admin", "pastor de grupo", "pastor principal"].includes(role) ||
      perms.includes("*") ||
      email === "alec@embaixadadecristo.org" ||
      (user.can_view_all_churches === true && (
        isAlecHeadRole ||
        /pastor/i.test(role) ||
        perms.includes("alec") ||
        perms.includes("alecscores") ||
        perms.includes("alec_manager")
      ));
    if (isGlobalApprover) return true;

    const isLocalApprover =
      isAlecHeadRole ||
      /local pastor|branch pastor|pastor local|pastor de igreja|group pastor|pastor de grupo/i.test(role) ||
      perms.includes("alec") ||
      perms.includes("alecscores") ||
      perms.includes("alec_manager");
    if (!isLocalApprover) return false;

    if (req && req.church_id && user.church_id && !user.can_view_all_churches) {
      return String(req.church_id) === String(user.church_id);
    }
    return true;
  }

  function getLatestRetakeRequestForStudentExam(user, examKey) {
    if (!user || !examKey) return null;
    const list = loadRetakeRequests();
    const uId = String(user.id || "").trim();
    const uEmail = String(user.email || "").trim().toLowerCase();
    return list.find((r) => {
      if (String(r.exam_key) !== String(examKey)) return false;
      if (uId && r.user_id && String(r.user_id) === uId) return true;
      if (uEmail && r.student_email && String(r.student_email).trim().toLowerCase() === uEmail) return true;
      return false;
    }) || null;
  }

  async function requestAlecExamRetake(examKey, reason = "") {
    const user = (window.isUserAuthenticated && window.activeUser) ? window.activeUser : null;
    if (!user) return { ok: false, error: "Not authenticated" };
    const exam = ALEC_EXAMS_CATALOG.find((e) => e.key === examKey);
    if (!exam) return { ok: false, error: "Exam not found" };

    const existing = getLatestRetakeRequestForStudentExam(user, examKey);
    if (existing && (existing.status === "pending" || existing.status === "approved")) {
      return { ok: true, record: existing };
    }

    const { registration, score } = findStudentAlecRecords(user);
    const churches = getChurchesOptions();
    const churchId = registration?.church_id || score?.church_id || user.church_id || "a1111111-1111-4111-8111-111111111101";
    const churchObj = churches.find((c) => String(c.id) === String(churchId));
    const nowIso = new Date().toISOString();
    const record = {
      id: typeof window.generateUuid === "function" ? window.generateUuid() : ("alec-retake-" + Date.now()),
      exam_key: exam.key,
      exam_title: exam.titlePt,
      user_id: isUuidStr(user.id) ? user.id : null,
      registration_id: isUuidStr(registration?.id) ? registration.id : null,
      score_id: isUuidStr(score?.id) ? score.id : null,
      church_id: isUuidStr(churchId) ? churchId : null,
      church_name: registration?.church_name || user.church_name || churchObj?.name || "",
      student_name: registration?.nome_completo || user.full_name || user.name || "Estudante ALEC",
      student_email: String(user.email || registration?.email || "").trim().toLowerCase() || null,
      current_score: Number(score?.[exam.scoreField] || 0),
      reason: String(reason || "").trim() || null,
      status: "pending",
      requested_at: nowIso,
      updated_at: nowIso
    };

    const list = [record, ...loadRetakeRequests().filter((r) => String(r.id) !== String(record.id))];
    saveRetakeRequestsLocal(list);

    const sb = getSupabaseClient();
    if (sb) {
      try {
        const { data, error } = await sb.from("alec_retake_requests").insert(record).select().single();
        if (!error && data?.id) {
          record.id = data.id;
          saveRetakeRequestsLocal([data, ...loadRetakeRequests().filter((r) => String(r.id) !== String(record.id) && String(r.id) !== String(data.id))]);
        }
      } catch (err) {
        console.warn("[ALEC Retake] insert warning:", err);
      }
    }
    return { ok: true, record };
  }

  async function decideAlecRetakeRequest(requestId, decision) {
    const user = (window.isUserAuthenticated && window.activeUser) ? window.activeUser : null;
    const list = loadRetakeRequests();
    const target = list.find((r) => String(r.id) === String(requestId));
    if (!target) return { ok: false, error: "Request not found" };
    if (!canApproveAlecRetake(user, target)) return { ok: false, error: "Not authorized" };
    if (!["approved", "rejected"].includes(decision)) return { ok: false, error: "Invalid decision" };

    const nowIso = new Date().toISOString();
    target.status = decision;
    target.decided_by_user_id = isUuidStr(user.id) ? user.id : null;
    target.decided_by_name = user.full_name || user.name || user.email || "Aprovador";
    target.decided_at = nowIso;
    target.updated_at = nowIso;
    saveRetakeRequestsLocal(list);

    const sb = getSupabaseClient();
    if (sb && isUuidStr(target.id)) {
      try {
        await sb.from("alec_retake_requests").update({
          status: target.status,
          decided_by_user_id: target.decided_by_user_id,
          decided_by_name: target.decided_by_name,
          decided_at: target.decided_at,
          updated_at: target.updated_at
        }).eq("id", target.id);
      } catch (err) {
        console.warn("[ALEC Retake] update warning:", err);
      }
    }
    return { ok: true, record: target };
  }

  function completeApprovedRetakeIfAny(userOrCandidate, examKey) {
    if (!userOrCandidate || !examKey) return;
    const list = loadRetakeRequests();
    const uId = String(userOrCandidate.user_id || userOrCandidate.id || "").trim();
    const uEmail = String(userOrCandidate.email || "").trim().toLowerCase();
    const approved = list.find((r) =>
      String(r.exam_key) === String(examKey) &&
      r.status === "approved" &&
      ((uId && r.user_id && String(r.user_id) === uId) || (uEmail && r.student_email && String(r.student_email).trim().toLowerCase() === uEmail))
    );
    if (!approved) return;
    approved.status = "completed";
    approved.updated_at = new Date().toISOString();
    saveRetakeRequestsLocal(list);
    const sb = getSupabaseClient();
    if (sb && isUuidStr(approved.id)) {
      void sb.from("alec_retake_requests").update({ status: "completed", updated_at: approved.updated_at }).eq("id", approved.id);
    }
  }

  function setAlecExamUnlocked(examKey, unlocked) {
    const cl = ensureCellLeadershipArrays();
    const map = getAlecUnlockedExams();
    map[examKey] = Boolean(unlocked);
    cl.alecUnlockedExams = map;
    try { localStorage.setItem(UNLOCKED_EXAMS_STORAGE, JSON.stringify(map)); } catch (_) {}
    if (typeof window.saveState === "function") window.saveState(`ALEC exam release updated: ${examKey}=${Boolean(unlocked)}`);
    void syncAlecExamSettingsToSupabase(examKey);
    return map;
  }

  function isAlecStudentUser(user) {
    if (!user) return false;
    const role = String(user.role || user.role_name || "").trim().toLowerCase();
    const perms = Array.isArray(user.department_permissions) ? user.department_permissions : [];
    return role === "alec student" || role === "alec_student" || role === "estudante alec" || perms.includes("alecStudent");
  }

  function isAlecStudentOnly(user) {
    if (!user) return false;
    const role = String(user.role || user.role_name || "").trim().toLowerCase();
    const perms = Array.isArray(user.department_permissions) ? user.department_permissions : [];
    const nonStudentPerms = perms.filter((p) => !["alecStudent", "alec_student"].includes(String(p || "")));
    return (role === "alec student" || role === "alec_student" || role === "estudante alec") && nonStudentPerms.length === 0;
  }

  function findStudentAlecRecords(user) {
    const cl = ensureCellLeadershipArrays();
    if (!user) return { registration: null, score: null };
    const uId = String(user.id || "").trim();
    const uEmail = String(user.email || "").trim().toLowerCase();
    const uPhone = String(user.phone || user.contacto || "").replace(/\D/g, "");
    const uName = normText(stripLeadingTitle(user.full_name || user.name || ""));

    const matchRecord = (r) => {
      if (!r) return false;
      if (uId && r.user_id && String(r.user_id) === uId) return true;
      const rName = normText(stripLeadingTitle(r.nome_completo || r.full_name || r.name || ""));
      if (uName && rName && rName !== uName) return false;
      const rEmail = String(r.email || "").trim().toLowerCase();
      if (uEmail && rEmail && rEmail === uEmail) return true;
      const rPhone = String(r.contacto || r.phone || r.telefone || "").replace(/\D/g, "");
      if (uPhone && rPhone && uPhone.length >= 7 && rPhone.endsWith(uPhone.slice(-8))) return true;
      return Boolean(uName && rName && rName === uName);
    };

    let registration = cl.alecRegistrations.find(matchRecord) || null;
    let score = cl.alecScores.find(matchRecord) || null;
    return { registration, score };
  }

  function resolveLoggedInAlecCandidate() {
    const user = (window.isUserAuthenticated && window.activeUser) ? window.activeUser : null;
    if (!user) return null;
    const { registration, score } = findStudentAlecRecords(user);
    const churches = getChurchesOptions();
    const churchId = registration?.church_id || score?.church_id || user.church_id || "a1111111-1111-4111-8111-111111111101";
    const matchedChurch = churches.find((c) => String(c.id) === String(churchId));
    return {
      isAuthenticated: true,
      user_id: user.id || "",
      nome_completo: registration?.nome_completo || score?.nome_completo || user.full_name || user.name || "",
      email: user.email || registration?.email || "",
      contacto: registration?.contacto || score?.contacto || user.phone || user.contacto || "",
      church_id: churchId,
      church_name: registration?.church_name || score?.church_name || user.church_name || matchedChurch?.name || "",
      celula: registration?.celula || score?.celula || user.cell_name || user.metadata?.cell_name || "",
      nome_do_lider_de_celula: registration?.nome_do_lider_de_celula || "",
      avatar_url: user.avatar_url || user.photo_url || ""
    };
  }

  function findOrCreateAlecScoreRow(candidate) {
    const cl = ensureCellLeadershipArrays();
    const cleanEmail = String(candidate.email || "").trim().toLowerCase();
    const cleanPhone = String(candidate.contacto || "").replace(/\D/g, "");
    const cleanName = normText(stripLeadingTitle(candidate.nome_completo));
    let score = cl.alecScores.find((s) => {
      const sn = normText(stripLeadingTitle(s.nome_completo || s.full_name || s.name || ""));
      const samePersonName = !cleanName || !sn || sn === cleanName;
      if (!samePersonName) return false;
      if (candidate.user_id && s.user_id && String(s.user_id) === String(candidate.user_id)) return true;
      const se = String(s.email || "").trim().toLowerCase();
      if (cleanEmail && se && se === cleanEmail) return true;
      const sp = String(s.contacto || s.phone || s.telefone || "").replace(/\D/g, "");
      if (cleanPhone && sp && cleanPhone.length >= 7 && sp.endsWith(cleanPhone.slice(-8))) return true;
      return Boolean(cleanName && sn && sn === cleanName);
    });
    const today = new Date().toISOString().slice(0, 10);
    if (!score) {
      score = {
        id: typeof window.generateUuid === "function" ? window.generateUuid() : ("alec-score-" + Date.now()),
        user_id: candidate.user_id || "",
        email: cleanEmail || "",
        church_id: candidate.church_id || "a1111111-1111-4111-8111-111111111101",
        church_name: candidate.church_name || "",
        igreja: candidate.church_id || candidate.church_name || "",
        nome_completo: candidate.nome_completo,
        contacto: candidate.contacto || "",
        celula: candidate.celula || "",
        fase_1_aula_1: 0,
        fase_1_aula_2: 0,
        fase_1_aula_3: 0,
        fase_1_aula_4: 0,
        fase_2_aula_1: 0,
        fase_2_aula_2: 0,
        fase_2_aula_3: 0,
        terminou: false,
        faixa_certificado_pago: false,
        certificado_emitido: false,
        estado: "Em Curso",
        status: "Em Curso",
        created_by: "ALEC Portal Online",
        updated_by: "ALEC Portal Online",
        created_at: today,
        updated_at: today
      };
      cl.alecScores.unshift(score);
    } else {
      if (candidate.user_id && !score.user_id) score.user_id = candidate.user_id;
      if (cleanEmail && !score.email) score.email = cleanEmail;
      if (candidate.celula && !score.celula) score.celula = candidate.celula;
      if (candidate.church_id && !score.church_id) score.church_id = candidate.church_id;
      if (candidate.church_name && !score.church_name) score.church_name = candidate.church_name;
      score.updated_at = today;
    }
    return score;
  }

  function stripLeadingTitle(rawName) {
    return String(rawName || "")
      .trim()
      .replace(/^(?:irm[aã]o|irm[aã]|brother|sister|di[aá]cono|diaconisa|pastor(?:a)?|evangelista|ap[oó]stolo)\s+/i, "")
      .replace(/^(?:irm[aã]o|irm[aã]|brother|sister|di[aá]cono|diaconisa|pastor(?:a)?|evangelista|ap[oó]stolo)\s+/i, "")
      .trim();
  }

  function formatDisplayWithTitle(tratamento, rawName) {
    const clean = stripLeadingTitle(rawName);
    const t = String(tratamento || "").trim();
    return t ? `${t} ${clean}`.trim() : clean;
  }

  function registerAlecCandidateFromPublic(payload) {
    const cl = ensureCellLeadershipArrays();
    const today = new Date().toISOString().slice(0, 10);
    const cleanEmail = String(payload.email || "").trim().toLowerCase();
    const cleanPhone = String(payload.contacto || "").replace(/\D/g, "");
    const sanitizedName = payload.tratamento ? stripLeadingTitle(payload.nome_completo) : String(payload.nome_completo || "").trim();
    const cleanName = normText(sanitizedName);
    let existing = cl.alecRegistrations.find((r) => {
      const rName = normText(stripLeadingTitle(r.nome_completo || r.full_name || r.name || ""));
      const samePersonName = !cleanName || !rName || rName === cleanName;
      if (!samePersonName) return false;
      if (payload.user_id && r.user_id && String(r.user_id) === String(payload.user_id)) return true;
      const re = String(r.email || "").trim().toLowerCase();
      if (cleanEmail && re && re === cleanEmail) return true;
      const rp = String(r.contacto || r.phone || r.telefone || "").replace(/\D/g, "");
      if (cleanPhone && rp && cleanPhone.length >= 7 && rp.endsWith(cleanPhone.slice(-8))) return true;
      return Boolean(cleanName && rName === cleanName);
    });
    if (!existing) {
      existing = {
        id: typeof window.generateUuid === "function" ? window.generateUuid() : ("alec-reg-" + Date.now()),
        user_id: payload.user_id || "",
        member_id: payload.member_id || "",
        tratamento: payload.tratamento || "",
        title: payload.tratamento || "",
        church_id: payload.church_id || "a1111111-1111-4111-8111-111111111101",
        church_name: payload.church_name || "",
        igreja: payload.church_id || payload.church_name || "",
        cell_group_id: payload.cell_group_id || "",
        cell_group_name: payload.cell_group_name || "",
        cell_id: payload.cell_id || "",
        nome_completo: sanitizedName || payload.nome_completo,
        contacto: payload.contacto || "",
        email: cleanEmail || "",
        celula: payload.celula || "",
        nome_do_lider_de_celula: payload.nome_do_lider_de_celula || "",
        avatar_url: payload.avatar_url || "",
        fez_escola_de_fundacao: Boolean(payload.fez_escola_de_fundacao),
        foundation_status: payload.foundation_status || "",
        baptized: Boolean(payload.baptized),
        is_partner: Boolean(payload.is_partner),
        is_tither: Boolean(payload.is_tither),
        e_lider: Boolean(payload.e_lider),
        motivo_de_fazer_alec: payload.motivo_de_fazer_alec || "",
        estado: "Em Formação",
        status: "Activo",
        submitted_from: "public_alec_link",
        created_by: payload.nome_completo,
        created_at: today,
        updated_at: today
      };
      cl.alecRegistrations.unshift(existing);
    } else {
      if (payload.user_id && !existing.user_id) existing.user_id = payload.user_id;
      if (payload.tratamento) { existing.tratamento = payload.tratamento; existing.title = payload.tratamento; }
      if (payload.cell_group_id) existing.cell_group_id = payload.cell_group_id;
      if (payload.cell_group_name) existing.cell_group_name = payload.cell_group_name;
      if (payload.cell_id) existing.cell_id = payload.cell_id;
      if (payload.avatar_url) existing.avatar_url = payload.avatar_url;
      if (cleanEmail && !existing.email) existing.email = cleanEmail;
      if (payload.contacto && !existing.contacto) existing.contacto = payload.contacto;
      if (payload.celula && !existing.celula) existing.celula = payload.celula;
      if (payload.nome_do_lider_de_celula && !existing.nome_do_lider_de_celula) existing.nome_do_lider_de_celula = payload.nome_do_lider_de_celula;
      existing.updated_at = today;
    }
    const scoreRow = findOrCreateAlecScoreRow(existing);
    if (existing.id && !scoreRow.registration_id) scoreRow.registration_id = existing.id;
    if (typeof window.saveState === "function") window.saveState(`ALEC public registration: ${existing.nome_completo}`);
    void (async () => {
      const savedReg = await syncAlecRegistrationToSupabase(existing);
      if (savedReg?.id) scoreRow.registration_id = savedReg.id;
      await syncAlecScoreToSupabase(scoreRow);
    })();
    return existing;
  }

  async function provisionAlecStudentAccount(payload) {
    const email = String(payload.email || "").trim().toLowerCase();
    const password = String(payload.password || "").trim();
    if (!email || !password || password.length < 6) return { ok: false, user: null, error: "Invalid credentials" };

    if (!window.state) window.state = {};
    if (!Array.isArray(window.state.users)) window.state.users = [];

    const existingIdx = window.state.users.findIndex((u) => String(u.email || "").trim().toLowerCase() === email);
    const nowIso = new Date().toISOString();
    let userRecord;

    if (existingIdx >= 0) {
      // Preserve existing user's primary role; just attach alecStudent capability
      const prev = window.state.users[existingIdx];
      const deptPerms = Array.from(new Set([...(Array.isArray(prev.department_permissions) ? prev.department_permissions : []), "alecStudent"]));
      userRecord = {
        ...prev,
        tratamento: payload.tratamento || prev.tratamento || "",
        title: payload.tratamento || prev.title || "",
        avatar_url: payload.avatar_url || prev.avatar_url || "",
        phone: prev.phone || payload.contacto || "",
        church_id: prev.church_id || payload.church_id || "a1111111-1111-4111-8111-111111111101",
        church_name: prev.church_name || payload.church_name || "",
        cell_group_id: prev.cell_group_id || payload.cell_group_id || "",
        cell_group_name: prev.cell_group_name || payload.cell_group_name || "",
        cell_id: prev.cell_id || payload.cell_id || "",
        cell_name: prev.cell_name || payload.celula || "",
        department_permissions: deptPerms,
        alec_status: prev.alec_status || "Em Formação",
        updated_at: nowIso.slice(0, 10)
      };
      window.state.users[existingIdx] = userRecord;
    } else {
      const newId = typeof window.generateUuid === "function" ? window.generateUuid() : ("alec-stu-" + Date.now());
      userRecord = {
        id: newId,
        tratamento: payload.tratamento || "",
        title: payload.tratamento || "",
        name: payload.nome_completo,
        full_name: payload.nome_completo,
        fullName: payload.nome_completo,
        email,
        phone: payload.contacto || "",
        avatar_url: payload.avatar_url || "",
        role: "ALEC Student",
        role_name: "Estudante ALEC",
        church_id: payload.church_id || "a1111111-1111-4111-8111-111111111101",
        church_name: payload.church_name || "",
        cell_group_id: payload.cell_group_id || "",
        cell_group_name: payload.cell_group_name || "",
        cell_id: payload.cell_id || "",
        cell_name: payload.celula || "",
        department_permissions: ["alecStudent"],
        permissions: ["alec_student.view"],
        has_dashboard_access: true,
        status: "Active",
        alec_status: "Em Formação",
        demo_password_hint: password,
        metadata: {
          role_name: "ALEC Student",
          tratamento: payload.tratamento || "",
          cell_group_id: payload.cell_group_id || "",
          cell_group_name: payload.cell_group_name || "",
          cell_id: payload.cell_id || "",
          cell_name: payload.celula || "",
          cell_leader_name: payload.nome_do_lider_de_celula || ""
        },
        created_at: nowIso,
        updated_at: nowIso.slice(0, 10)
      };
      window.state.users.push(userRecord);
      if (payload.avatar_url) {
        try {
          const k = typeof window.getUserAvatarStorageKey === "function"
            ? window.getUserAvatarStorageKey(userRecord)
            : `ce_user_avatar_${userRecord.id || email}`;
          localStorage.setItem(k, payload.avatar_url);
        } catch (_) {}
        if (typeof window.persistUserAvatarToDatabase === "function") {
          void window.persistUserAvatarToDatabase(userRecord, payload.avatar_url);
        }
      }

      // Provision on Supabase Auth + public.users when available
      if (typeof window.saveUserToSupabase === "function") {
        try {
          const provInput = { ...userRecord, password };
          const ok = await window.saveUserToSupabase(provInput);
          if (!ok) {
            return { ok: false, user: null, error: "Supabase provisioning failed" };
          }
          if (provInput.id) userRecord.id = provInput.id;
          if (provInput.auth_user_id) userRecord.auth_user_id = provInput.auth_user_id;
          if (provInput.role_id) userRecord.role_id = provInput.role_id;
        } catch (err) {
          console.warn("[ALEC Student] Supabase provisioning error:", err);
          return { ok: false, user: null, error: err?.message || "Supabase provisioning error" };
        }
      }

      // Establish real Supabase Auth session immediately so reloads/SW updates never log the student out
      try {
        if (window.CESupabaseBridge?.trySupabaseLogin) {
          await window.CESupabaseBridge.trySupabaseLogin(email, password);
        } else {
          const sb = getSupabaseClient();
          if (sb?.auth?.signInWithPassword) {
            await sb.auth.signInWithPassword({ email, password });
          }
        }
      } catch (_) {}
    }

    if (typeof window.saveState === "function") window.saveState(`ALEC Student provisioned: ${email}`);
    return { ok: true, user: userRecord };
  }

  function enterAlecStudentSession(userObj) {
    if (!userObj) return;
    const cleanUser = { ...userObj };
    delete cleanUser.password;
    window.activeUser = cleanUser;
    window.isUserAuthenticated = true;
    try { localStorage.setItem("ce-auth-user", JSON.stringify(cleanUser)); } catch (_) {}
    try {
      localStorage.setItem("ce_auth_session_v1", JSON.stringify({
        user: cleanUser,
        mode: "supabase",
        savedAt: Date.now()
      }));
    } catch (_) {}
    document.getElementById("publicCellReportView")?.classList.add("d-none");
    document.getElementById("loginView")?.classList.add("d-none");
    document.getElementById("appView")?.classList.remove("d-none");
    if (typeof window.enterAlecStudentDashboard === "function") {
      window.enterAlecStudentDashboard(cleanUser);
    } else if (typeof window.setRoute === "function") {
      window.location.hash = "#alecStudentPortal";
      window.setRoute("alecStudentPortal");
    }
  }

  function recordAlecExamResult(exam, candidate, answers) {
    const keysStore = getAnswerKeysStore();
    const examKeyMap = keysStore[exam.key] || {};
    const totalQuestions = exam.questions.length;
    let gradedCount = 0;
    let correctCount = 0;
    exam.questions.forEach((q) => {
      const correctOpt = examKeyMap[q.id];
      if (correctOpt) {
        gradedCount++;
        if (String(answers[q.id] || "").trim() === String(correctOpt).trim()) correctCount++;
      }
    });
    const getExamMaxScore = (examOrPhase) => ((typeof examOrPhase === "object" ? examOrPhase?.phase : examOrPhase) === 2 ? 10 : 20);
    const maxScore = getExamMaxScore(exam);
    const hasKey = totalQuestions > 0 && gradedCount === totalQuestions;
    // Never turn answered questions into full credit when the exam is ungraded.
    // A score is recorded only when every question has a configured answer.
    const scorePct = hasKey ? Math.round((correctCount / totalQuestions) * maxScore) : 0;

    const reg = registerAlecCandidateFromPublic(candidate);
    const scoreRow = findOrCreateAlecScoreRow(candidate);
    if (hasKey) completeApprovedRetakeIfAny(candidate, exam.key);
    if (reg?.id && !scoreRow.registration_id) scoreRow.registration_id = reg.id;
    if (hasKey) scoreRow[exam.scoreField] = scorePct;

    const all7Done = ALEC_EXAMS_CATALOG.every((ex) => Number(scoreRow[ex.scoreField] || 0) > 0);
    if (all7Done) {
      scoreRow.terminou = true;
      scoreRow.estado = "Terminou";
      scoreRow.status = "Terminou";
    }
    scoreRow.updated_at = new Date().toISOString().slice(0, 10);

    const submissionRecord = {
      id: typeof window.generateUuid === "function" ? window.generateUuid() : `alec-sub-${Date.now()}`,
      exam_key: exam.key,
      exam_title: exam.titlePt,
      score_field: exam.scoreField,
      registration_id: reg?.id || "",
      score_id: scoreRow?.id || "",
      user_id: candidate.user_id || "",
      email: candidate.email || "",
      candidate_name: candidate.nome_completo,
      contacto: candidate.contacto,
      church_id: candidate.church_id || "",
      church_name: candidate.church_name,
      celula: candidate.celula,
      score_pct: scorePct,
      correct_count: correctCount,
      graded_count: gradedCount,
      total_questions: totalQuestions,
      has_answer_key: hasKey,
      answers,
      submitted_at: new Date().toISOString()
    };
    saveExamSubmission(submissionRecord);
    if (typeof window.saveState === "function") {
      window.saveState(hasKey
        ? `ALEC exam submitted: ${exam.key} (${candidate.nome_completo} - ${scorePct}/${maxScore})`
        : `ALEC exam submitted without answer key: ${exam.key} (${candidate.nome_completo}; ungraded)`);
    }
    void (async () => {
      const savedScore = await syncAlecScoreToSupabase(scoreRow);
      if (savedScore?.id) submissionRecord.score_id = savedScore.id;
      await syncAlecExamSubmissionToSupabase(submissionRecord);
    })();
    return { scoreRow, submissionRecord };
  }

  function isPublicAlecRoute(hashValue = "") {
    const clean = String(hashValue || window.location.hash || "").replace(/^#\/?/, "").trim();
    return clean === "alec-register" || clean.startsWith("alec-exam/");
  }

  function getPublicAlecHost() {
    document.getElementById("loginView")?.classList.add("d-none");
    document.getElementById("appView")?.classList.add("d-none");
    const host = document.getElementById("publicCellReportView");
    if (host) host.classList.remove("d-none");
    return host;
  }

  let publicLookupHydrated = false;
  let publicLookupPending = false;
  function hydratePublicAlecLookupData(onReady) {
    if (publicLookupHydrated || publicLookupPending) {
      if (publicLookupHydrated && typeof onReady === "function") onReady();
      return;
    }
    publicLookupPending = true;
    (async () => {
      try {
        if (!window.state) window.state = {};
        const sb = getSupabaseClient();
        const extractRows = (r) => Array.isArray(r) ? r : (Array.isArray(r?.data) ? r.data : []);

        if (!Array.isArray(window.state.members) || !window.state.members.length) {
          let rows = [];
          if (window.CEMembersData?.listMembers) {
            rows = extractRows(await window.CEMembersData.listMembers());
          }
          if (!rows.length && sb) {
            const pageSize = 1000;
            for (let page = 0; page < 6; page++) {
              const from = page * pageSize;
              const { data, error } = await sb.from("members").select("*").range(from, from + pageSize - 1);
              if (error || !Array.isArray(data) || !data.length) break;
              rows = rows.concat(data);
              if (data.length < pageSize) break;
            }
          }
          if (!rows.length && window.CESupabase?.supabaseList) {
            rows = extractRows(await window.CESupabase.supabaseList("members", { limit: 3000 }));
          }
          if (rows.length) window.state.members = rows;
        }

        if (!Array.isArray(window.state.cellGroups) || window.state.cellGroups.length <= 20) {
          let rows = [];
          if (window.CECellMinistryData?.listCellGroups) {
            rows = extractRows(await window.CECellMinistryData.listCellGroups());
          }
          if (!rows.length && window.CESupabase?.supabaseList) {
            rows = extractRows(await window.CESupabase.supabaseList("cell_groups", { limit: 500 }));
          }
          if (!rows.length && sb) {
            const { data } = await sb.from("cell_groups").select("*").limit(500);
            if (Array.isArray(data)) rows = data;
          }
          if (rows.length) window.state.cellGroups = rows;
        }

        if (!Array.isArray(window.state.cells) || window.state.cells.length <= 5) {
          let rows = [];
          if (window.CECellMinistryData?.listCells) {
            rows = extractRows(await window.CECellMinistryData.listCells());
          }
          if (!rows.length && window.CESupabase?.supabaseList) {
            rows = extractRows(await window.CESupabase.supabaseList("cells", { limit: 1000 }));
          }
          if (!rows.length && sb) {
            const { data } = await sb.from("cells").select("*").limit(1000);
            if (Array.isArray(data)) rows = data;
          }
          if (rows.length) window.state.cells = rows.filter((c) => String(c.status || "").toLowerCase() !== "inactive");
        }

        if (Array.isArray(window.state.members) && window.state.members.length) {
          publicLookupHydrated = true;
        }
        if (typeof onReady === "function") onReady();
      } catch (err) {
        console.warn("[ALEC Lookup] hydratePublicAlecLookupData warning:", err);
      } finally {
        publicLookupPending = false;
      }
    })();
  }

  function getCurrentTheme() {
    const dt = document.documentElement?.dataset?.theme || document.body?.dataset?.theme || localStorage.getItem("ce_theme") || "dark";
    return dt === "light" ? "light" : "dark";
  }

  function renderPublicFormToolbar(isPt, extraHtml = "") {
    const curTheme = getCurrentTheme();
    return `
      <div class="d-flex align-items-center gap-2 flex-wrap">
        <div class="dash-lang-switch" role="group" aria-label="${isPt ? "Idioma" : "Language"}">
          <button type="button" data-alec-switch-lang="pt" class="${isPt ? "active" : ""}">PT</button>
          <button type="button" data-alec-switch-lang="en" class="${!isPt ? "active" : ""}">EN</button>
        </div>
        <div class="dash-theme-switch" role="group" aria-label="${isPt ? "Tema" : "Theme"}">
          <button type="button" data-theme-toggle="light" class="theme-toggle-btn ${curTheme === "light" ? "active" : ""}" title="${isPt ? "Modo Claro" : "Light Mode"}" aria-label="${isPt ? "Modo Claro" : "Light Mode"}">
            <i class="bi bi-sun"></i>
          </button>
          <button type="button" data-theme-toggle="dark" class="theme-toggle-btn ${curTheme === "dark" ? "active" : ""}" title="${isPt ? "Modo Escuro" : "Dark Mode"}" aria-label="${isPt ? "Modo Escuro" : "Dark Mode"}">
            <i class="bi bi-moon-stars"></i>
          </button>
        </div>
        ${extraHtml}
        <button type="button" class="btn btn-sm btn-outline-danger" data-alec-close-form title="${isPt ? "Fechar / Cancelar" : "Close / Cancel"}"><i class="bi bi-x-lg me-1"></i>${isPt ? "Fechar" : "Close"}</button>
      </div>
    `;
  }

  function bindPublicFormToolbarEvents(host, onLangChanged) {
    host.querySelectorAll("[data-alec-switch-lang]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextLang = btn.dataset.alecSwitchLang === "en" ? "en" : "pt";
        if (nextLang === getLang()) return;
        window.lang = nextLang;
        try {
          localStorage.setItem("ce_lang", nextLang);
          localStorage.setItem("ce_language", nextLang);
        } catch (_) {}
        document.documentElement.lang = nextLang;
        if (typeof window.applyLanguage === "function") {
          try { window.applyLanguage(nextLang); } catch (_) {}
        }
        if (typeof onLangChanged === "function") onLangChanged(nextLang);
      });
    });

    host.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextTheme = btn.dataset.themeToggle === "light" ? "light" : "dark";
        if (typeof window.applyTheme === "function") {
          window.applyTheme(nextTheme);
        } else {
          document.documentElement.dataset.theme = nextTheme;
          document.documentElement.setAttribute("data-bs-theme", nextTheme);
          document.body.dataset.theme = nextTheme;
          document.body.setAttribute("data-bs-theme", nextTheme);
          document.documentElement.classList.toggle("theme-light", nextTheme === "light");
          document.documentElement.classList.toggle("theme-dark", nextTheme === "dark");
          try { localStorage.setItem("ce_theme", nextTheme); } catch (_) {}
        }
        host.querySelectorAll("[data-theme-toggle]").forEach((b) => {
          b.classList.toggle("active", b.dataset.themeToggle === nextTheme);
        });
      });
    });
  }

  function renderPublicAlecRegistrationForm(successRecord = null, provisionedUser = null, draft = null, nonQualifiedInfo = null) {
    const host = getPublicAlecHost();
    if (!host) return;
    const isPt = getLang() === "pt";
    const churches = getChurchesOptions();
    hydratePublicAlecLookupData(() => {
      const f = host.querySelector("#publicAlecRegForm");
      if (!f) return;
      const ni = f.querySelector("#pubAlecFullName");
      if (ni && ni.value.trim().length >= 2) {
        ni.dispatchEvent(new Event("input", { bubbles: true }));
      }
      const cs = f.querySelector("#pubAlecChurch");
      if (cs && cs.value && (!f.querySelector("#pubAlecCellGroup")?.options || f.querySelector("#pubAlecCellGroup").options.length <= 1)) {
        cs.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });

    const motivationOptions = [
      { value: "want_cell_leader", pt: "Quero ser Líder de Célula", en: "I want to be a Cell Leader", qualifies: true },
      { value: "already_cell_leader", pt: "Sou um Líder de Célula", en: "I am a Cell Leader", qualifies: true },
      { value: "not_sure", pt: "Não tenho certeza", en: "I am not sure", qualifies: false },
      { value: "leader_sent_me", pt: "Meu líder mandou", en: "My leader sent me", qualifies: false },
      { value: "not_interested", pt: "Na verdade não tenho interesse", en: "Actually, I am not interested", qualifies: false },
      { value: "other", pt: "Outra resposta", en: "Other answer", qualifies: false }
    ];

    host.innerHTML = `
      <div class="container py-4" style="max-width: 780px;">
        <div class="panel glass-panel p-4 rounded-4 shadow-lg">
          <div class="d-flex align-items-center justify-content-between flex-wrap gap-3 pb-3 mb-3 border-bottom border-secondary border-opacity-25">
            <div class="d-flex align-items-center gap-3">
              <img src="assets/logo-ce.png" alt="Christ Embassy" style="width:52px;height:52px;object-fit:contain;" onerror="this.style.display='none'">
              <div>
                <span class="badge bg-warning text-dark mb-1">${isPt ? "ALEC — ACADEMIA DE LIDERANÇA" : "ALEC — LEADERSHIP ACADEMY"}</span>
                <h2 class="fs-4 fw-bold mb-0">${isPt ? "Inscrição de Candidato & Conta de Estudante ALEC" : "ALEC Candidate Registration & Student Account"}</h2>
                <small class="text-secondary">${isPt ? "Christ Embassy Moçambique · Crie a sua conta para acompanhar aulas, notas e exames" : "Christ Embassy Mozambique · Create your account to track lessons, grades & exams"}</small>
              </div>
            </div>
            ${renderPublicFormToolbar(isPt, `<a href="#login" class="btn btn-sm btn-outline-secondary" data-alec-go-login><i class="bi bi-box-arrow-in-right me-1"></i>${isPt ? "Já tenho conta" : "Already registered"}</a>`)}
          </div>

          ${successRecord ? `
            <div class="alert alert-success p-4 rounded-3 text-center">
              <i class="bi bi-check-circle-fill fs-1 text-success d-block mb-2"></i>
              <h4 class="fw-bold mb-1">${isPt ? "Inscrição & Conta Criadas com Sucesso!" : "Registration & Student Account Created!"}</h4>
              <p class="mb-2">${isPt ? "Bem-vindo(a)," : "Welcome,"} <strong>${esc(formatDisplayWithTitle(successRecord.tratamento, successRecord.nome_completo))}</strong>! ${isPt ? "Os seus dados já estão no Cadastro e Pauta ALEC." : "Your details are now in the ALEC Registry & Scores sheet."}</p>
              ${successRecord.email ? `<p class="small mb-3">${isPt ? "O seu e-mail de acesso:" : "Your login email:"} <code>${esc(successRecord.email)}</code></p>` : ""}
              <div class="d-flex justify-content-center gap-2 flex-wrap">
                ${provisionedUser ? `<button type="button" id="alecEnterStudentPortalBtn" class="btn btn-ce-gold fw-bold"><i class="bi bi-mortarboard-fill me-2"></i>${isPt ? "Entrar no Meu Portal de Estudante ALEC" : "Enter My ALEC Student Portal"}</button>` : ""}
                <button type="button" class="btn btn-sm btn-outline-secondary" onclick="window.CEAlecPublicForms.renderPublicAlecRegistrationForm(null, null)">${isPt ? "Nova Inscrição" : "New Registration"}</button>
                <button type="button" class="btn btn-sm btn-outline-danger" data-alec-close-form>${isPt ? "Fechar" : "Close"}</button>
              </div>
            </div>
          ` : nonQualifiedInfo ? `
            <div class="alert alert-info p-4 rounded-3 text-center" id="pubAlecNonQualifiedThankYou">
              <i class="bi bi-chat-heart-fill fs-1 text-info d-block mb-2"></i>
              <h4 class="fw-bold mb-2">${isPt ? "Obrigado pela sua resposta!" : "Thank you for your response!"}</h4>
              <p class="mb-2">
                ${isPt ? "Agradecemos a sua sinceridade," : "We appreciate your honesty,"}
                <strong>${esc(formatDisplayWithTitle(nonQualifiedInfo.tratamento, nonQualifiedInfo.nome_completo || ""))}</strong>.
              </p>
              <p class="mb-3">
                ${isPt
                  ? `O seu líder de célula${nonQualifiedInfo.nome_do_lider_de_celula ? ` (<strong>${esc(nonQualifiedInfo.nome_do_lider_de_celula)}</strong>)` : ""} vai entrar em contacto consigo em breve.`
                  : `Your cell leader${nonQualifiedInfo.nome_do_lider_de_celula ? ` (<strong>${esc(nonQualifiedInfo.nome_do_lider_de_celula)}</strong>)` : ""} will contact you soon.`}
              </p>
              <p class="small text-secondary mb-3">${isPt ? "Nenhuma conta ou credencial de acesso foi criada neste momento." : "No student account or login credentials were created at this time."}</p>
              <div class="d-flex justify-content-center gap-2 flex-wrap">
                <button type="button" class="btn btn-sm btn-outline-secondary" onclick="window.CEAlecPublicForms.renderPublicAlecRegistrationForm(null, null)">${isPt ? "Voltar ao Formulário" : "Back to Form"}</button>
                <button type="button" class="btn btn-sm btn-outline-danger" data-alec-close-form>${isPt ? "Fechar" : "Close"}</button>
              </div>
            </div>
          ` : `
            <form id="publicAlecRegForm" class="row g-3">
              <!-- Profile Picture Uploader -->
              <div class="col-12">
                <div class="d-flex align-items-center gap-3 p-3 rounded-3 border border-secondary border-opacity-25">
                  <div id="pubAlecAvatarPreview" class="rounded-circle overflow-hidden d-flex align-items-center justify-content-center fw-bold fs-4 flex-shrink-0" style="width:68px;height:68px;background:linear-gradient(135deg,#f5c451,#d97706);color:#0f172a;">
                    <i class="bi bi-person-fill"></i>
                  </div>
                  <div class="flex-grow-1">
                    <div class="fw-semibold small mb-1">${isPt ? "Imagem de Perfil (Opcional)" : "Profile Picture (Optional)"}</div>
                    <div class="d-flex gap-2 flex-wrap">
                      <label class="btn btn-sm btn-outline-warning mb-0" style="cursor:pointer;">
                        <i class="bi bi-camera-fill me-1"></i>${isPt ? "Carregar Foto" : "Upload Photo"}
                        <input type="file" id="pubAlecAvatarFile" accept="image/*" class="d-none">
                      </label>
                      <button type="button" id="pubAlecAvatarRemoveBtn" class="btn btn-sm btn-outline-danger d-none"><i class="bi bi-trash"></i></button>
                    </div>
                    <input type="hidden" name="avatar_url" id="pubAlecAvatarData" value="">
                  </div>
                </div>
              </div>

              <!-- Ecclesiastical Title + Full Name with Smart Member Autocomplete -->
              <div class="col-12 col-md-4">
                <label class="form-label fw-semibold">${isPt ? "Forma de Tratamento *" : "Title / Form of Address *"}</label>
                <select name="tratamento" id="pubAlecTreatment" class="form-select" required>
                  <option value="">${isPt ? "Seleccione..." : "Select..."}</option>
                  ${TREATMENT_OPTIONS.map((t) => `<option value="${esc(t.value)}">${esc(isPt ? t.pt : t.en)}</option>`).join("")}
                </select>
              </div>
              <div class="col-12 col-md-8 position-relative">
                <label class="form-label fw-semibold">${isPt ? "Nome Completo *" : "Full Name *"} <small class="text-secondary fw-normal">(${isPt ? "auto-preenche se já estiver na célula" : "auto-fills if registered in cell"})</small></label>
                <input type="text" name="nome_completo" id="pubAlecFullName" class="form-control" required autocomplete="off" placeholder="${isPt ? "Comece a digitar o seu nome..." : "Start typing your name..."}">
                <div id="pubAlecAutocompleteList" class="list-group position-absolute w-100 shadow-lg d-none" style="z-index: 50; top: 100%; max-height: 220px; overflow-y: auto;"></div>
                <input type="hidden" name="member_id" id="pubAlecMemberId" value="">
              </div>

              <div class="col-12 col-md-6">
                <label class="form-label fw-semibold">${isPt ? "Contacto / WhatsApp *" : "Contact / WhatsApp *"}</label>
                <input type="text" name="contacto" id="pubAlecPhone" class="form-control" required placeholder="+258 84 ...">
              </div>
              <div class="col-12 col-md-6">
                <label class="form-label fw-semibold">${isPt ? "Igreja *" : "Church *"}</label>
                <select name="church_id" id="pubAlecChurch" class="form-select" required>
                  <option value="">${isPt ? "Seleccione a sua igreja..." : "Select your church..."}</option>
                  ${churches.map((c) => `<option value="${esc(c.id)}" data-name="${esc(c.name)}">${esc(c.name)}</option>`).join("")}
                </select>
              </div>

              <!-- Cascading Cell Group & Cell Selectors -->
              <div class="col-12 col-md-6">
                <label class="form-label fw-semibold">${isPt ? "Grupo de Célula *" : "Cell Group *"}</label>
                <select name="cell_group_id" id="pubAlecCellGroup" class="form-select">
                  <option value="">${isPt ? "Seleccione primeiro a igreja..." : "Select church first..."}</option>
                </select>
                <input type="hidden" name="cell_group_name" id="pubAlecCellGroupName" value="">
              </div>
              <div class="col-12 col-md-6">
                <label class="form-label fw-semibold">${isPt ? "Célula *" : "Cell *"}</label>
                <select name="cell_id" id="pubAlecCellSelect" class="form-select">
                  <option value="">${isPt ? "Seleccione a sua célula..." : "Select your cell..."}</option>
                </select>
                <input type="text" name="celula" id="pubAlecCellText" class="form-control mt-2 d-none" placeholder="${isPt ? "Digite o nome da sua célula..." : "Type your cell name..."}">
              </div>

              <div class="col-12">
                <label class="form-label fw-semibold">${isPt ? "Nome do Líder de Célula" : "Cell Leader Name"}</label>
                <input type="text" name="nome_do_lider_de_celula" id="pubAlecLeaderName" class="form-control" placeholder="${isPt ? "Preenchido automaticamente ao escolher a célula" : "Auto-filled when selecting cell"}">
              </div>

              <!-- Live Ministry & Stewardship Record pulled from Database -->
              <div class="col-12" id="pubAlecStewardshipBox">
                <div class="p-3 rounded-3 border border-info border-opacity-25" style="background: rgba(14, 165, 233, 0.06);">
                  <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                    <span class="small fw-bold text-uppercase text-info"><i class="bi bi-database-check me-1"></i>${isPt ? "Informação Ministerial & Mordomia (Base de Dados)" : "Ministry & Stewardship Info (Database)"}</span>
                    <span id="pubAlecMatchBadge" class="badge bg-secondary-subtle text-secondary">${isPt ? "A aguardar identificação..." : "Waiting for member match..."}</span>
                  </div>
                  <div class="row g-2 small">
                    <div class="col-6 col-md-3">
                      <div class="p-2 rounded border border-secondary border-opacity-25">
                        <div class="text-secondary" style="font-size:0.72rem;">${isPt ? "Escola de Fundação" : "Foundation School"}</div>
                        <strong id="pubAlecFsStatus">${isPt ? "Não Confirmado" : "Not Confirmed"}</strong>
                      </div>
                    </div>
                    <div class="col-6 col-md-3">
                      <div class="p-2 rounded border border-secondary border-opacity-25">
                        <div class="text-secondary" style="font-size:0.72rem;">${isPt ? "Baptismo" : "Baptism"}</div>
                        <strong id="pubAlecBaptismStatus">${isPt ? "Não Confirmado" : "Not Confirmed"}</strong>
                      </div>
                    </div>
                    <div class="col-6 col-md-3">
                      <div class="p-2 rounded border border-secondary border-opacity-25">
                        <div class="text-secondary" style="font-size:0.72rem;">${isPt ? "Parceiro" : "Partner"}</div>
                        <strong id="pubAlecPartnerStatus">${isPt ? "Não Confirmado" : "Not Confirmed"}</strong>
                      </div>
                    </div>
                    <div class="col-6 col-md-3">
                      <div class="p-2 rounded border border-secondary border-opacity-25">
                        <div class="text-secondary" style="font-size:0.72rem;">${isPt ? "Dizimista" : "Tither"}</div>
                        <strong id="pubAlecTitheStatus">${isPt ? "Não Confirmado" : "Not Confirmed"}</strong>
                      </div>
                    </div>
                  </div>
                  <input type="hidden" name="foundation_status" id="pubAlecFsStatusInput" value="">
                  <input type="hidden" name="baptized" id="pubAlecBaptizedInput" value="0">
                  <input type="hidden" name="is_partner" id="pubAlecPartnerInput" value="0">
                  <input type="hidden" name="is_tither" id="pubAlecTitherInput" value="0">
                </div>
              </div>

              <div class="col-12 col-md-6">
                <div class="form-check form-switch">
                  <input class="form-check-input" type="checkbox" id="pubAlecFs" name="fez_escola_de_fundacao" value="1">
                  <label class="form-check-label" for="pubAlecFs">${isPt ? "Já concluiu a Escola de Fundação?" : "Completed Foundation School?"}</label>
                </div>
              </div>
              <div class="col-12 col-md-6">
                <div class="form-check form-switch">
                  <input class="form-check-input" type="checkbox" id="pubAlecLeader" name="e_lider" value="1">
                  <label class="form-check-label" for="pubAlecLeader">${isPt ? "Já é Líder de Célula?" : "Already a Cell Leader?"}</label>
                </div>
              </div>

              <!-- Leadership Motivation Qualification Question -->
              <div class="col-12 mt-3" id="pubAlecMotivationSection">
                <div class="p-3 rounded-3 border border-secondary border-opacity-50" style="background: rgba(148, 163, 184, 0.06);">
                  <label class="form-label fw-bold mb-2">
                    <i class="bi bi-question-circle-fill text-warning me-2"></i>${isPt ? "Porquê você quer fazer curso de liderança? *" : "Why do you want to take the leadership course? *"}
                  </label>
                  <div class="row g-2" id="pubAlecMotivationOptions">
                    ${motivationOptions.map((opt, idx) => `
                      <div class="col-12 col-md-6">
                        <label class="d-flex align-items-center gap-2 p-2 rounded-2 border border-secondary border-opacity-25 h-100" style="cursor:pointer;">
                          <input class="form-check-input mt-0 flex-shrink-0" type="radio" name="leadership_motivation" id="pubAlecMot_${idx}" value="${esc(opt.value)}">
                          <span class="small fw-medium">${esc(isPt ? opt.pt : opt.en)}</span>
                        </label>
                      </div>
                    `).join("")}
                  </div>
                  <div id="pubAlecMotivationOtherBox" class="mt-3 d-none">
                    <label class="form-label small fw-semibold" for="pubAlecMotivationOther">${isPt ? "Escreva a sua resposta *" : "Write your answer *"}</label>
                    <textarea name="leadership_motivation_other" id="pubAlecMotivationOther" class="form-control" rows="3" placeholder="${isPt ? "Descreva o motivo..." : "Describe your reason..."}"></textarea>
                  </div>
                  <div id="pubAlecNonQualNotice" class="alert alert-info py-2 px-3 small mt-3 mb-0 d-none">
                    <i class="bi bi-info-circle-fill me-1"></i>${isPt ? "Obrigado pela sua honestidade. Clique em \"Enviar Resposta\" para concluir — o seu líder de célula entrará em contacto consigo." : "Thank you for your honesty. Click \"Submit Response\" to finish — your cell leader will contact you."}
                  </div>
                </div>
              </div>

              <!-- Student Portal Credentials Section (hidden until candidate qualifies) -->
              <div class="col-12 mt-3 d-none" id="pubAlecCredentialsSection">
                <div class="p-3 rounded-3 border border-warning border-opacity-50" style="background: rgba(245, 196, 81, 0.06);">
                  <h6 class="fw-bold mb-1"><i class="bi bi-shield-lock-fill text-warning me-2"></i>${isPt ? "Credenciais de Acesso ao Portal do Estudante" : "Student Portal Login Credentials"}</h6>
                  <small class="text-secondary d-block mb-3">${isPt ? "Defina o seu e-mail e palavra-passe para aceder ao seu progresso, notas e exames já auto-preenchidos." : "Set your email and password to access your progress, grades, and auto-filled exams."}</small>
                  <div class="row g-3">
                    <div class="col-12">
                      <label class="form-label small fw-semibold">${isPt ? "E-mail de Acesso *" : "Login Email *"}</label>
                      <input type="email" name="email" id="pubAlecEmail" class="form-control" autocomplete="email" placeholder="seu.email@exemplo.com">
                    </div>
                    <div class="col-12 col-md-6">
                      <label class="form-label small fw-semibold">${isPt ? "Palavra-passe * (mín. 6 caracteres)" : "Password * (min. 6 characters)"}</label>
                      <div class="input-group">
                        <input type="password" name="password" id="pubAlecPassword" class="form-control" minlength="6" autocomplete="new-password" placeholder="••••••">
                        <button type="button" class="btn btn-outline-secondary" id="pubAlecTogglePass" tabindex="-1" aria-label="${isPt ? "Mostrar palavra-passe" : "Show password"}"><i class="bi bi-eye"></i></button>
                      </div>
                    </div>
                    <div class="col-12 col-md-6">
                      <label class="form-label small fw-semibold">${isPt ? "Confirmar Palavra-passe *" : "Confirm Password *"}</label>
                      <div class="input-group">
                        <input type="password" name="confirm_password" id="pubAlecConfirmPassword" class="form-control" minlength="6" autocomplete="new-password" placeholder="••••••">
                        <button type="button" class="btn btn-outline-secondary" id="pubAlecToggleConfirmPass" tabindex="-1" aria-label="${isPt ? "Mostrar confirmação" : "Show confirm password"}"><i class="bi bi-eye"></i></button>
                      </div>
                      <div id="pubAlecPasswordMatchStatus" class="small mt-1 d-none"></div>
                    </div>
                    <div class="col-12 d-none" id="pubAlecPasswordStrengthBox">
                      <div class="p-2 px-3 rounded-2 border border-secondary border-opacity-25" style="background: rgba(148, 163, 184, 0.08);">
                        <div class="d-flex justify-content-between align-items-center mb-1">
                          <small class="fw-semibold" style="opacity: 0.85;">${isPt ? "Segurança da palavra-passe:" : "Password strength:"}</small>
                          <span id="pubAlecPasswordStrengthBadge" class="badge bg-danger">Fraca</span>
                        </div>
                        <div class="progress mb-2" style="height: 6px; background: rgba(148, 163, 184, 0.25);">
                          <div id="pubAlecPasswordStrengthBar" class="progress-bar" role="progressbar" style="width: 0%; transition: width 0.2s ease, background 0.2s ease;"></div>
                        </div>
                        <div class="d-flex flex-wrap gap-1 mb-2" id="pubAlecPasswordRules">
                          <span class="badge bg-secondary-subtle text-secondary border border-secondary border-opacity-25" data-pwd-rule="upper"><i class="bi bi-circle me-1"></i>${isPt ? "Maiúscula (A–Z)" : "Uppercase (A–Z)"}</span>
                          <span class="badge bg-secondary-subtle text-secondary border border-secondary border-opacity-25" data-pwd-rule="lower"><i class="bi bi-circle me-1"></i>${isPt ? "Minúscula (a–z)" : "Lowercase (a–z)"}</span>
                          <span class="badge bg-secondary-subtle text-secondary border border-secondary border-opacity-25" data-pwd-rule="number"><i class="bi bi-circle me-1"></i>${isPt ? "Número (0–9)" : "Number (0–9)"}</span>
                          <span class="badge bg-secondary-subtle text-secondary border border-secondary border-opacity-25" data-pwd-rule="symbol"><i class="bi bi-circle me-1"></i>${isPt ? "Símbolo (!@#$)" : "Symbol (!@#$)"}</span>
                          <span class="badge bg-secondary-subtle text-secondary border border-secondary border-opacity-25" data-pwd-rule="len8"><i class="bi bi-circle me-1"></i>${isPt ? "8+ caracteres" : "8+ chars"}</span>
                        </div>
                        <div id="pubAlecPasswordSuggestion" class="small text-warning"></div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div id="pubAlecRegError" class="col-12 text-danger small mt-2 d-none"></div>

              <div class="col-12 pt-2 d-flex gap-2 flex-wrap">
                <button type="button" class="btn btn-outline-secondary py-2 px-4" data-alec-close-form>
                  <i class="bi bi-x-circle me-1"></i>${isPt ? "Cancelar" : "Cancel"}
                </button>
                <button type="submit" id="pubAlecRegSubmitBtn" class="btn btn-ce-gold flex-grow-1 py-2 fw-bold">
                  <i class="bi bi-send-check-fill me-2"></i>${isPt ? "Concluir Inscrição & Criar Conta de Estudante" : "Complete Registration & Create Student Account"}
                </button>
              </div>
            </form>
          `}
        </div>
      </div>
    `;

    host.querySelectorAll("[data-alec-close-form]").forEach((btn) => {
      btn.addEventListener("click", () => closePublicAlecForm());
    });

    const captureRegDraft = () => {
      const f = host.querySelector("#publicAlecRegForm");
      if (!f) return null;
      return {
        tratamento: f.querySelector("#pubAlecTreatment")?.value || "",
        nome_completo: f.querySelector("#pubAlecFullName")?.value || "",
        member_id: f.querySelector("#pubAlecMemberId")?.value || "",
        contacto: f.querySelector("#pubAlecPhone")?.value || "",
        church_id: f.querySelector("#pubAlecChurch")?.value || "",
        cell_group_id: f.querySelector("#pubAlecCellGroup")?.value || "",
        cell_id: f.querySelector("#pubAlecCellSelect")?.value || "",
        celula: f.querySelector("#pubAlecCellText")?.value || "",
        nome_do_lider_de_celula: f.querySelector("#pubAlecLeaderName")?.value || "",
        email: f.querySelector("#pubAlecEmail")?.value || "",
        avatar_url: f.querySelector("#pubAlecAvatarData")?.value || "",
        fez_escola_de_fundacao: Boolean(f.querySelector("#pubAlecFs")?.checked),
        e_lider: Boolean(f.querySelector("#pubAlecLeader")?.checked),
        leadership_motivation: f.querySelector('input[name="leadership_motivation"]:checked')?.value || "",
        leadership_motivation_other: f.querySelector("#pubAlecMotivationOther")?.value || ""
      };
    };

    bindPublicFormToolbarEvents(host, () => {
      renderPublicAlecRegistrationForm(successRecord, provisionedUser, captureRegDraft(), nonQualifiedInfo);
    });

    const enterBtn = host.querySelector("#alecEnterStudentPortalBtn");
    if (enterBtn && provisionedUser) {
      enterBtn.addEventListener("click", () => enterAlecStudentSession(provisionedUser));
    }

    const form = host.querySelector("#publicAlecRegForm");
    if (form) {
      const churchSel = form.querySelector("#pubAlecChurch");
      const groupSel = form.querySelector("#pubAlecCellGroup");
      const groupNameInput = form.querySelector("#pubAlecCellGroupName");
      const cellSel = form.querySelector("#pubAlecCellSelect");
      const cellTextInput = form.querySelector("#pubAlecCellText");
      const leaderInput = form.querySelector("#pubAlecLeaderName");
      const nameInput = form.querySelector("#pubAlecFullName");
      const phoneInput = form.querySelector("#pubAlecPhone");
      const emailInput = form.querySelector("#pubAlecEmail");
      const treatmentSel = form.querySelector("#pubAlecTreatment");
      const memberIdInput = form.querySelector("#pubAlecMemberId");
      const acList = form.querySelector("#pubAlecAutocompleteList");
      const avatarFile = form.querySelector("#pubAlecAvatarFile");
      const avatarPreview = form.querySelector("#pubAlecAvatarPreview");
      const avatarData = form.querySelector("#pubAlecAvatarData");
      const avatarRemoveBtn = form.querySelector("#pubAlecAvatarRemoveBtn");

      const populateCellGroups = (churchId, selectedGroupId = "") => {
        const groups = getCellGroupsByChurch(churchId);
        groupSel.innerHTML = `<option value="">${groups.length ? (isPt ? "Seleccione o grupo de célula..." : "Select cell group...") : (isPt ? "Sem grupos registados (opcional)" : "No cell groups (optional)")}</option>` +
          groups.map((g) => `<option value="${esc(g.id)}" data-name="${esc(g.name)}" ${String(g.id) === String(selectedGroupId) ? "selected" : ""}>${esc(g.name)}</option>`).join("");
        const selOpt = groupSel.options[groupSel.selectedIndex];
        if (groupNameInput) groupNameInput.value = selOpt?.dataset?.name || "";
      };

      const populateCells = (churchId, groupId, selectedCellId = "", fallbackCellName = "") => {
        const cells = getCellsByGroupOrChurch(churchId, groupId);
        cellSel.innerHTML = `<option value="">${cells.length ? (isPt ? "Seleccione a sua célula..." : "Select your cell...") : (isPt ? "Outra célula (digitar abaixo)" : "Other cell (type below)")}</option>` +
          cells.map((c) => `<option value="${esc(c.id)}" data-name="${esc(c.name)}" data-leader="${esc(c.leader_name)}" ${(selectedCellId && String(c.id) === String(selectedCellId)) || (fallbackCellName && normText(c.name) === normText(fallbackCellName)) ? "selected" : ""}>${esc(c.name)}</option>`).join("") +
          `<option value="__other__">${isPt ? "Outra célula..." : "Other cell..."}</option>`;
        const selOpt = cellSel.options[cellSel.selectedIndex];
        if (selOpt && selOpt.value && selOpt.value !== "__other__") {
          cellTextInput.value = selOpt.dataset.name || "";
          cellTextInput.classList.add("d-none");
          if (selOpt.dataset.leader && leaderInput) leaderInput.value = selOpt.dataset.leader;
        } else if (fallbackCellName) {
          cellSel.value = "__other__";
          cellTextInput.value = fallbackCellName;
          cellTextInput.classList.remove("d-none");
        } else if (!cells.length) {
          cellTextInput.classList.remove("d-none");
        } else {
          cellTextInput.classList.add("d-none");
        }
      };

      const updateStewardshipUI = (queryObj) => {
        const st = resolveMemberStewardshipProfile(queryObj);
        const fsEl = form.querySelector("#pubAlecFsStatus");
        const bapEl = form.querySelector("#pubAlecBaptismStatus");
        const parEl = form.querySelector("#pubAlecPartnerStatus");
        const titEl = form.querySelector("#pubAlecTitheStatus");
        const badgeEl = form.querySelector("#pubAlecMatchBadge");
        if (fsEl) { fsEl.textContent = st.foundationLabel; fsEl.className = st.foundationCompleted ? "text-success" : ""; }
        if (bapEl) { bapEl.textContent = st.baptismLabel; bapEl.className = st.isBaptized ? "text-success" : ""; }
        if (parEl) { parEl.textContent = st.partnershipLabel; parEl.className = st.isPartner ? "text-success" : ""; }
        if (titEl) { titEl.textContent = st.tithingLabel; titEl.className = st.isTither ? "text-success" : ""; }
        if (badgeEl) {
          if (st.matchedMember) {
            badgeEl.textContent = isPt ? "Membro encontrado na base de dados" : "Member matched in database";
            badgeEl.className = "badge bg-success";
          } else {
            badgeEl.textContent = isPt ? "Sem registo prévio confirmado" : "No prior record matched";
            badgeEl.className = "badge bg-secondary-subtle text-secondary";
          }
        }
        const fsSwitch = form.querySelector("#pubAlecFs");
        if (fsSwitch && st.foundationCompleted) fsSwitch.checked = true;
        form.querySelector("#pubAlecFsStatusInput").value = st.foundationLabel;
        form.querySelector("#pubAlecBaptizedInput").value = st.isBaptized ? "1" : "0";
        form.querySelector("#pubAlecPartnerInput").value = st.isPartner ? "1" : "0";
        form.querySelector("#pubAlecTitherInput").value = st.isTither ? "1" : "0";
        return st;
      };

      const applyMatchedMember = (m) => {
        if (!m) return;
        const mTitle = normalizeTreatmentValue(m.title || m.tratamento || "");
        if (mTitle && treatmentSel) treatmentSel.value = mTitle;
        const rawFullName = String(m.full_name || m.name || m.nome || "").trim();
        nameInput.value = rawFullName;
        if (memberIdInput) memberIdInput.value = String(m.id || "");
        const rawPhone = String(m.phone || m.telefone || m.contacto || "").trim();
        const rawEmail = String(m.email || "").trim().toLowerCase();
        if (rawPhone && phoneInput && !phoneInput.value) phoneInput.placeholder = maskPhonePartial(rawPhone);
        if (rawEmail && emailInput && !emailInput.value) emailInput.placeholder = maskEmailPartial(rawEmail);
        const chId = String(m.church_id || "");
        if (chId && churchSel) {
          churchSel.value = chId;
          populateCellGroups(chId, m.cell_group_id || "");
          populateCells(chId, m.cell_group_id || "", m.cell_id || "", m.cell_name || m.celula || "");
        }
        const leaderSwitch = form.querySelector("#pubAlecLeader");
        if (leaderSwitch && /leader|l[ií]der/i.test(String(m.cell_role || ""))) leaderSwitch.checked = true;
        if (m.photo_url && avatarPreview && avatarData) {
          avatarData.value = m.photo_url;
          avatarPreview.innerHTML = `<img src="${esc(m.photo_url)}" alt="Avatar" style="width:100%;height:100%;object-fit:cover;">`;
          avatarRemoveBtn?.classList.remove("d-none");
        }
        updateStewardshipUI({ _memberObj: m, member_id: m.id, email: m.email, phone: m.phone || m.telefone, nome_completo: rawFullName });
        acList?.classList.add("d-none");
      };

      churchSel?.addEventListener("change", () => {
        populateCellGroups(churchSel.value);
        populateCells(churchSel.value, "");
      });

      groupSel?.addEventListener("change", () => {
        const opt = groupSel.options[groupSel.selectedIndex];
        if (groupNameInput) groupNameInput.value = opt?.dataset?.name || "";
        populateCells(churchSel.value, groupSel.value);
      });

      cellSel?.addEventListener("change", () => {
        const opt = cellSel.options[cellSel.selectedIndex];
        if (cellSel.value === "__other__") {
          cellTextInput.classList.remove("d-none");
          cellTextInput.focus();
        } else if (opt && opt.value) {
          cellTextInput.value = opt.dataset.name || "";
          cellTextInput.classList.add("d-none");
          if (opt.dataset.leader && leaderInput) leaderInput.value = opt.dataset.leader;
        }
      });

      const renderAcSuggestions = (q) => {
        if (!acList) return;
        const matches = searchMembersForAlecAutocomplete(q);
        if (!matches.length) {
          acList.classList.add("d-none");
          acList.innerHTML = "";
          return;
        }
        acList.innerHTML = matches.map((m, idx) => {
          const chName = getChurchesOptions().find((c) => String(c.id) === String(m.church_id))?.name || m.church_name || "";
          const cName = m.cell_name || m.celula || "";
          const maskedPhone = maskPhonePartial(m.phone || m.telefone || m.contacto);
          const maskedEmail = maskEmailPartial(m.email);
          return `
            <button type="button" class="list-group-item list-group-item-action text-start py-2" data-alec-ac-idx="${idx}">
              <div class="fw-semibold small">${esc((m.title || m.tratamento ? `${m.title || m.tratamento} ` : "") + (m.full_name || m.name || ""))}</div>
              <small class="text-secondary">${esc([maskedPhone, maskedEmail, cName, chName].filter(Boolean).join(" · "))}</small>
            </button>
          `;
        }).join("");
        acList.classList.remove("d-none");
        acList.querySelectorAll("[data-alec-ac-idx]").forEach((btn) => {
          btn.addEventListener("click", () => applyMatchedMember(matches[Number(btn.dataset.alecAcIdx)]));
        });
      };

      nameInput?.addEventListener("input", () => {
        if (memberIdInput) memberIdInput.value = "";
        renderAcSuggestions(nameInput.value);
      });
      phoneInput?.addEventListener("blur", () => {
        updateStewardshipUI({ nome_completo: nameInput.value, phone: phoneInput.value, email: emailInput.value });
      });
      emailInput?.addEventListener("blur", () => {
        updateStewardshipUI({ nome_completo: nameInput.value, phone: phoneInput.value, email: emailInput.value });
      });

      avatarFile?.addEventListener("change", async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const dataUrl = await compressAlecAvatarFile(file);
          avatarData.value = dataUrl;
          avatarPreview.innerHTML = `<img src="${esc(dataUrl)}" alt="Avatar" style="width:100%;height:100%;object-fit:cover;">`;
          avatarRemoveBtn?.classList.remove("d-none");
        } catch (_) {}
      });
      avatarRemoveBtn?.addEventListener("click", () => {
        avatarData.value = "";
        avatarFile.value = "";
        avatarPreview.innerHTML = `<i class="bi bi-person-fill"></i>`;
        avatarRemoveBtn.classList.add("d-none");
      });

      const credentialsSection = form.querySelector("#pubAlecCredentialsSection");
      const passwordInput = form.querySelector("#pubAlecPassword");
      const confirmPasswordInput = form.querySelector("#pubAlecConfirmPassword");
      const motivationOtherBox = form.querySelector("#pubAlecMotivationOtherBox");
      const motivationOtherInput = form.querySelector("#pubAlecMotivationOther");
      const nonQualNotice = form.querySelector("#pubAlecNonQualNotice");
      const submitBtnEl = form.querySelector("#pubAlecRegSubmitBtn");

      const syncMotivationQualificationUI = () => {
        const selectedVal = form.querySelector('input[name="leadership_motivation"]:checked')?.value || "";
        const selectedOpt = motivationOptions.find((o) => o.value === selectedVal) || null;
        const isQualified = Boolean(selectedOpt?.qualifies);
        const isOther = selectedVal === "other";
        const isNonQualified = Boolean(selectedVal) && !isQualified;

        if (credentialsSection) credentialsSection.classList.toggle("d-none", !isQualified);
        if (emailInput) emailInput.required = isQualified;
        if (passwordInput) passwordInput.required = isQualified;
        if (confirmPasswordInput) confirmPasswordInput.required = isQualified;

        if (motivationOtherBox) motivationOtherBox.classList.toggle("d-none", !isOther);
        if (motivationOtherInput) motivationOtherInput.required = isOther;

        if (nonQualNotice) nonQualNotice.classList.toggle("d-none", !isNonQualified);

        if (submitBtnEl) {
          submitBtnEl.innerHTML = isNonQualified
            ? `<i class="bi bi-send-fill me-2"></i>${isPt ? "Enviar Resposta" : "Submit Response"}`
            : `<i class="bi bi-send-check-fill me-2"></i>${isPt ? "Concluir Inscrição & Criar Conta de Estudante" : "Complete Registration & Create Student Account"}`;
        }
      };

      form.querySelectorAll('input[name="leadership_motivation"]').forEach((radio) => {
        radio.addEventListener("change", () => {
          if (radio.value === "already_cell_leader") {
            const ldrSwitch = form.querySelector("#pubAlecLeader");
            if (ldrSwitch && !ldrSwitch.checked) ldrSwitch.checked = true;
          }
          syncMotivationQualificationUI();
        });
      });

      const strengthBox = form.querySelector("#pubAlecPasswordStrengthBox");
      const strengthBadge = form.querySelector("#pubAlecPasswordStrengthBadge");
      const strengthBar = form.querySelector("#pubAlecPasswordStrengthBar");
      const strengthSuggestion = form.querySelector("#pubAlecPasswordSuggestion");
      const matchStatusEl = form.querySelector("#pubAlecPasswordMatchStatus");

      const updatePasswordMatchUI = () => {
        if (!matchStatusEl || !passwordInput || !confirmPasswordInput) return;
        const p1 = passwordInput.value || "";
        const p2 = confirmPasswordInput.value || "";
        if (!p2.length) {
          matchStatusEl.classList.add("d-none");
          return;
        }
        matchStatusEl.classList.remove("d-none");
        if (p1 === p2) {
          matchStatusEl.className = "small mt-1 text-success";
          matchStatusEl.innerHTML = `<i class="bi bi-check-circle-fill me-1"></i>${isPt ? "As palavras-passe coincidem" : "Passwords match"}`;
        } else {
          matchStatusEl.className = "small mt-1 text-danger";
          matchStatusEl.innerHTML = `<i class="bi bi-x-circle-fill me-1"></i>${isPt ? "As palavras-passe não coincidem" : "Passwords do not match"}`;
        }
      };

      const updatePasswordStrengthUI = () => {
        if (!strengthBox || !passwordInput) return;
        const res = evaluatePasswordStrength(passwordInput.value, isPt);
        if (res.empty) {
          strengthBox.classList.add("d-none");
          updatePasswordMatchUI();
          return;
        }
        strengthBox.classList.remove("d-none");
        if (strengthBadge) {
          strengthBadge.className = `badge bg-${res.color}${res.color === "warning" ? " text-dark" : ""}`;
          strengthBadge.textContent = res.label;
        }
        if (strengthBar) {
          const barBg = res.level === "strong" ? "#16a34a" : (res.level === "moderate" ? "#d97706" : "#dc2626");
          strengthBar.className = `progress-bar bg-${res.color}`;
          strengthBar.style.width = `${res.pct}%`;
          strengthBar.style.background = barBg;
        }
        form.querySelectorAll("[data-pwd-rule]").forEach((el) => {
          const ruleKey = el.getAttribute("data-pwd-rule");
          const ok = Boolean(res.rules?.[ruleKey]);
          el.className = ok
            ? "badge bg-success-subtle text-success border border-success border-opacity-50"
            : "badge bg-secondary-subtle text-secondary border border-secondary border-opacity-25";
          const icon = el.querySelector("i");
          if (icon) icon.className = ok ? "bi bi-check-circle-fill me-1" : "bi bi-circle me-1";
        });
        if (strengthSuggestion) {
          strengthSuggestion.className = `small ${res.level === "strong" ? "text-success" : (res.level === "moderate" ? "text-warning" : "text-danger")}`;
          strengthSuggestion.innerHTML = `<i class="bi ${res.level === "strong" ? "bi-shield-check" : "bi-shield-exclamation"} me-1"></i>${esc(res.suggestion)}`;
        }
        updatePasswordMatchUI();
      };

      const bindEyeToggle = (btnId, inputEl) => {
        const btn = form.querySelector(btnId);
        if (!btn || !inputEl) return;
        btn.addEventListener("click", () => {
          const isHidden = inputEl.type === "password";
          inputEl.type = isHidden ? "text" : "password";
          const icon = btn.querySelector("i");
          if (icon) icon.className = isHidden ? "bi bi-eye-slash" : "bi bi-eye";
        });
      };
      bindEyeToggle("#pubAlecTogglePass", passwordInput);
      bindEyeToggle("#pubAlecToggleConfirmPass", confirmPasswordInput);
      passwordInput?.addEventListener("input", updatePasswordStrengthUI);
      confirmPasswordInput?.addEventListener("input", updatePasswordMatchUI);

      // Restore draft if user switched language mid-form
      if (draft) {
        if (draft.tratamento && treatmentSel) treatmentSel.value = draft.tratamento;
        if (draft.nome_completo && nameInput) nameInput.value = draft.nome_completo;
        if (draft.member_id && memberIdInput) memberIdInput.value = draft.member_id;
        if (draft.contacto && phoneInput) phoneInput.value = draft.contacto;
        if (draft.email && emailInput) emailInput.value = draft.email;
        if (draft.church_id && churchSel) {
          churchSel.value = draft.church_id;
          populateCellGroups(draft.church_id, draft.cell_group_id || "");
          populateCells(draft.church_id, draft.cell_group_id || "", draft.cell_id || "", draft.celula || "");
        }
        if (draft.nome_do_lider_de_celula && leaderInput) leaderInput.value = draft.nome_do_lider_de_celula;
        if (draft.avatar_url && avatarPreview && avatarData) {
          avatarData.value = draft.avatar_url;
          avatarPreview.innerHTML = `<img src="${esc(draft.avatar_url)}" alt="Avatar" style="width:100%;height:100%;object-fit:cover;">`;
          avatarRemoveBtn?.classList.remove("d-none");
        }
        const fsSwitch = form.querySelector("#pubAlecFs");
        const ldrSwitch = form.querySelector("#pubAlecLeader");
        if (fsSwitch) fsSwitch.checked = Boolean(draft.fez_escola_de_fundacao);
        if (ldrSwitch) ldrSwitch.checked = Boolean(draft.e_lider);
        if (draft.leadership_motivation) {
          const motRadio = form.querySelector(`input[name="leadership_motivation"][value="${CSS.escape(draft.leadership_motivation)}"]`);
          if (motRadio) motRadio.checked = true;
        }
        if (draft.leadership_motivation_other && motivationOtherInput) {
          motivationOtherInput.value = draft.leadership_motivation_other;
        }
        if (draft.member_id || draft.nome_completo || draft.contacto || draft.email) {
          updateStewardshipUI({ member_id: draft.member_id, nome_completo: draft.nome_completo, phone: draft.contacto, email: draft.email });
        }
      }

      syncMotivationQualificationUI();

      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const errBox = form.querySelector("#pubAlecRegError");
        const submitBtn = form.querySelector("#pubAlecRegSubmitBtn");
        const fd = new FormData(form);
        const selectedMotivation = String(fd.get("leadership_motivation") || "").trim();
        const motivationOtherText = String(fd.get("leadership_motivation_other") || "").trim();
        const selectedMotObj = motivationOptions.find((o) => o.value === selectedMotivation) || null;
        const resolvedCellName = (cellSel.value && cellSel.value !== "__other__")
          ? (cellSel.options[cellSel.selectedIndex]?.dataset?.name || String(fd.get("celula") || "").trim())
          : String(fd.get("celula") || "").trim();

        if (!resolvedCellName) {
          if (errBox) { errBox.textContent = isPt ? "Por favor, seleccione ou indique a sua célula." : "Please select or enter your cell."; errBox.classList.remove("d-none"); }
          return;
        }
        if (!selectedMotObj) {
          if (errBox) { errBox.textContent = isPt ? "Por favor, responda porquê você quer fazer o curso de liderança." : "Please answer why you want to take the leadership course."; errBox.classList.remove("d-none"); }
          return;
        }
        if (selectedMotivation === "other" && !motivationOtherText) {
          if (errBox) { errBox.textContent = isPt ? "Por favor, escreva a sua resposta no campo de texto." : "Please write your answer in the text box."; errBox.classList.remove("d-none"); }
          return;
        }

        // Non-qualifying answers: do NOT create student credentials or account; thank & inform cell leader will contact
        if (!selectedMotObj.qualifies) {
          if (errBox) errBox.classList.add("d-none");
          renderPublicAlecRegistrationForm(null, null, null, {
            tratamento: String(fd.get("tratamento") || "").trim(),
            nome_completo: String(fd.get("nome_completo") || "").trim(),
            nome_do_lider_de_celula: String(fd.get("nome_do_lider_de_celula") || "").trim(),
            motivation: selectedMotivation,
            motivation_other: motivationOtherText
          });
          return;
        }

        const email = String(fd.get("email") || "").trim().toLowerCase();
        const password = String(fd.get("password") || "").trim();
        const confirmPassword = String(fd.get("confirm_password") || "").trim();

        if (!email || !email.includes("@")) {
          if (errBox) { errBox.textContent = isPt ? "Introduza um e-mail válido." : "Please enter a valid email address."; errBox.classList.remove("d-none"); }
          return;
        }
        if (password.length < 6) {
          if (errBox) { errBox.textContent = isPt ? "A palavra-passe deve ter pelo menos 6 caracteres." : "Password must be at least 6 characters."; errBox.classList.remove("d-none"); }
          return;
        }
        if (password !== confirmPassword) {
          if (errBox) { errBox.textContent = isPt ? "As palavras-passe não coincidem." : "Passwords do not match."; errBox.classList.remove("d-none"); }
          return;
        }
        if (errBox) errBox.classList.add("d-none");
        if (submitBtn) submitBtn.disabled = true;

        const submittedTratamento = String(fd.get("tratamento") || "").trim();
        const submittedRawName = String(fd.get("nome_completo") || "").trim();
        const cleanSubmittedName = submittedTratamento ? stripLeadingTitle(submittedRawName) : submittedRawName;

        // Guard against hijacking an existing account/Pauta when an email is already registered
        let emailTaken = false;
        let emailMatchesName = false;
        const sbClient = getSupabaseClient();
        if (sbClient) {
          try {
            const { data: availRes, error: availErr } = await sbClient.rpc("check_alec_email_availability", {
              p_email: email,
              p_full_name: cleanSubmittedName
            });
            if (!availErr && availRes && availRes.available === false) {
              emailTaken = true;
              emailMatchesName = Boolean(availRes.matches_name);
            }
          } catch (_) {}
        }
        if (!emailTaken) {
          const clCheck = ensureCellLeadershipArrays();
          const localReg = clCheck.alecRegistrations.find((r) => String(r.email || "").trim().toLowerCase() === email);
          const localUser = (Array.isArray(window.state?.users) ? window.state.users : []).find((u) => String(u.email || "").trim().toLowerCase() === email);
          const foundRec = localReg || localUser;
          if (foundRec) {
            emailTaken = true;
            const existingCleanName = normText(stripLeadingTitle(foundRec.nome_completo || foundRec.full_name || foundRec.name || ""));
            emailMatchesName = Boolean(existingCleanName && normText(cleanSubmittedName) && existingCleanName === normText(cleanSubmittedName));
          }
        }
        if (emailTaken) {
          if (submitBtn) submitBtn.disabled = false;
          if (errBox) {
            errBox.textContent = emailMatchesName
              ? (isPt
                ? "Já existe uma conta registada com este e-mail. Clique em \"Já tenho conta\" no topo para iniciar sessão."
                : "An account with this email already exists. Click \"Already registered\" at the top to sign in.")
              : (isPt
                ? "Este e-mail já está registado para outro utilizador. Por favor, utilize outro e-mail para criar a sua conta."
                : "This email is already registered to another user. Please use a different email address to create your account.");
            errBox.classList.remove("d-none");
          }
          return;
        }

        const chOpt = churchSel?.options?.[churchSel.selectedIndex];
        const grpOpt = groupSel?.options?.[groupSel.selectedIndex];
        const basePayload = {
          tratamento: submittedTratamento,
          nome_completo: cleanSubmittedName,
          member_id: String(fd.get("member_id") || "").trim(),
          contacto: String(fd.get("contacto") || "").trim(),
          email,
          password,
          avatar_url: String(fd.get("avatar_url") || "").trim(),
          church_id: String(fd.get("church_id") || "").trim(),
          church_name: chOpt?.dataset?.name || chOpt?.textContent?.trim() || "",
          cell_group_id: String(fd.get("cell_group_id") || "").trim(),
          cell_group_name: grpOpt?.dataset?.name || String(fd.get("cell_group_name") || "").trim(),
          cell_id: (cellSel.value && cellSel.value !== "__other__") ? cellSel.value : "",
          celula: resolvedCellName,
          nome_do_lider_de_celula: String(fd.get("nome_do_lider_de_celula") || "").trim(),
          fez_escola_de_fundacao: fd.get("fez_escola_de_fundacao") === "1",
          foundation_status: String(fd.get("foundation_status") || "").trim(),
          baptized: fd.get("baptized") === "1",
          is_partner: fd.get("is_partner") === "1",
          is_tither: fd.get("is_tither") === "1",
          e_lider: fd.get("e_lider") === "1",
          motivo_de_fazer_alec: isPt ? selectedMotObj.pt : selectedMotObj.en
        };

        const prov = await provisionAlecStudentAccount(basePayload);
        if (!prov?.ok || !prov?.user) {
          if (submitBtn) submitBtn.disabled = false;
          if (errBox) {
            errBox.textContent = isPt
              ? "Não foi possível criar a sua conta no servidor. Verifique os dados e tente novamente."
              : "Could not create your account on the server. Please check your details and try again.";
            errBox.classList.remove("d-none");
          }
          return;
        }
        const rec = registerAlecCandidateFromPublic({
          ...basePayload,
          user_id: prov.user.id || ""
        });
        renderPublicAlecRegistrationForm(rec, prov.user);
      });
    }
  }

  function renderPublicAlecExamForm(examKey, resultObj = null, examDraft = null) {
    const host = getPublicAlecHost();
    if (!host) return;
    const isPt = getLang() === "pt";
    const exam = ALEC_EXAMS_CATALOG.find((e) => e.key === examKey);
    if (!exam) {
      host.innerHTML = `<div class="container py-5 text-center"><div class="alert alert-danger">${isPt ? "Exame ALEC não encontrado." : "ALEC Exam not found."}</div></div>`;
      return;
    }
    const churches = getChurchesOptions();
    const authCandidate = resolveLoggedInAlecCandidate();
    const examAnswerKey = getAnswerKeysStore()[exam.key] || {};
    const examHasCompleteAnswerKey = exam.questions.every((question) => Boolean(examAnswerKey[question.id]));
    let retakeBlockedInfo = null;
    if (!resultObj && authCandidate && window.activeUser) {
      const { score: stuScore } = findStudentAlecRecords(window.activeUser);
      const prevScore = Number(stuScore?.[exam.scoreField] || 0);
      if (prevScore > 0) {
        const latestReq = getLatestRetakeRequestForStudentExam(window.activeUser, exam.key);
        if (!latestReq || latestReq.status !== "approved") {
          retakeBlockedInfo = { prevScore, latestReq };
        }
      }
    }

    host.innerHTML = `
      <div class="container py-4" style="max-width: 820px;">
        <div class="panel glass-panel p-4 rounded-4 shadow-lg">
          <div class="d-flex align-items-center justify-content-between flex-wrap gap-3 pb-3 mb-3 border-bottom border-secondary border-opacity-25">
            <div class="d-flex align-items-center gap-3">
              <img src="assets/logo-ce.png" alt="Christ Embassy" style="width:52px;height:52px;object-fit:contain;" onerror="this.style.display='none'">
              <div>
                <span class="badge bg-warning text-dark mb-1">ALEC · ${isPt ? `FASE ${exam.phase} — AULA ${exam.lesson}` : `PHASE ${exam.phase} — LESSON ${exam.lesson}`}</span>
                <h2 class="fs-4 fw-bold mb-0">${esc(isPt ? exam.titlePt : exam.titleEn)}</h2>
                <small class="text-secondary">${exam.questions.length} ${isPt ? "questões · Resultado enviado automaticamente para a Pauta ALEC" : "questions · Score sent directly to ALEC Pauta"}</small>
              </div>
            </div>
            ${renderPublicFormToolbar(isPt, authCandidate ? `<button type="button" class="btn btn-sm btn-outline-warning" data-alec-return-portal><i class="bi bi-arrow-left me-1"></i>${isPt ? "Voltar ao Meu Portal ALEC" : "Back to My ALEC Portal"}</button>` : "")}
          </div>

          ${resultObj ? `
            <div class="alert ${resultObj.submissionRecord.has_answer_key ? "alert-success" : "alert-warning"} p-4 rounded-3 text-center">
              <i class="bi ${resultObj.submissionRecord.has_answer_key ? "bi-award-fill text-warning" : "bi-hourglass-split text-warning"} fs-1 d-block mb-2"></i>
              <h3 class="fw-bold mb-1">${resultObj.submissionRecord.has_answer_key
                ? (isPt ? "Exame Submetido com Sucesso!" : "Exam Submitted Successfully!")
                : (isPt ? "Exame Submetido · Aguardando Correcção" : "Exam Submitted · Awaiting Grading")}</h3>
              <p class="mb-2"><strong>${esc(resultObj.submissionRecord.candidate_name)}</strong> — ${esc(isPt ? exam.titlePt : exam.titleEn)}</p>
              ${resultObj.submissionRecord.has_answer_key ? `<div class="display-5 fw-bold text-success my-2">${resultObj.submissionRecord.score_pct} / ${exam.phase === 2 ? 10 : 20}</div>` : `<div class="fs-4 fw-bold my-2">${isPt ? "Sem nota atribuída" : "No score assigned"}</div>`}
              <p class="small text-secondary mb-3">
                ${resultObj.submissionRecord.has_answer_key
                  ? (isPt ? `Acertou ${resultObj.submissionRecord.correct_count} de ${resultObj.submissionRecord.graded_count} questões avaliadas.` : `Scored ${resultObj.submissionRecord.correct_count} out of ${resultObj.submissionRecord.graded_count} graded questions.`)
                  : (isPt ? "As respostas foram guardadas, mas este exame não tem um gabarito completo. Nenhuma nota foi atribuída ou alterada na Pauta ALEC." : "Your answers were saved, but this exam does not have a complete answer key. No score was assigned or changed in the ALEC Pauta.")}
              </p>
              <div class="d-flex justify-content-center gap-2 flex-wrap">
                ${authCandidate ? `<button type="button" class="btn btn-ce-gold fw-bold" data-alec-return-portal><i class="bi bi-mortarboard-fill me-1"></i>${isPt ? "Voltar ao Meu Portal de Estudante" : "Back to My Student Portal"}</button>` : `<button type="button" class="btn btn-sm btn-outline-secondary" onclick="window.CEAlecPublicForms.renderPublicAlecExamForm('${esc(exam.key)}', null)">${isPt ? "Submeter Outro Candidato" : "Submit Another Candidate"}</button>`}
              </div>
            </div>
          ` : retakeBlockedInfo ? `
            <div class="alert alert-warning p-4 rounded-3 text-center">
              <i class="bi bi-shield-lock-fill fs-1 text-warning d-block mb-2"></i>
              <h4 class="fw-bold mb-2">${isPt ? "Exame Já Realizado" : "Exam Already Completed"}</h4>
              <p class="mb-2">${isPt ? `Já possui a nota de <strong>${retakeBlockedInfo.prevScore} / ${exam.phase === 2 ? 10 : 20}</strong> registada na Pauta ALEC para este exame.` : `You already have a recorded score of <strong>${retakeBlockedInfo.prevScore} / ${exam.phase === 2 ? 10 : 20}</strong> in the ALEC Pauta for this exam.`}</p>
              <p class="small text-secondary mb-3">
                ${retakeBlockedInfo.latestReq?.status === "pending"
                  ? (isPt ? "O seu pedido de recorrência já foi enviado e aguarda aprovação da liderança ALEC ou Pastoral." : "Your retake request has been submitted and is awaiting approval from ALEC or Pastoral leadership.")
                  : (isPt ? "Para refazer este exame, solicite uma recorrência. Apenas a Head de ALEC (Nacional/Local) ou o Pastor (Grupo/Igreja Local) pode autorizar." : "To retake this exam, request a retake. Only the National/Local ALEC Head or Group/Local Pastor can authorize it.")}
              </p>
              <div class="d-flex justify-content-center gap-2 flex-wrap">
                ${retakeBlockedInfo.latestReq?.status === "pending"
                  ? `<span class="badge bg-info text-dark py-2 px-3"><i class="bi bi-hourglass-split me-1"></i>${isPt ? "Recorrência Solicitada (Pendente)" : "Retake Requested (Pending)"}</span>`
                  : `<button type="button" class="btn btn-warning fw-semibold" data-alec-request-retake="${esc(exam.key)}"><i class="bi bi-arrow-repeat me-1"></i>${isPt ? "Pedir Recorrência" : "Request Retake"}</button>`}
                <button type="button" class="btn btn-outline-secondary" data-alec-return-portal><i class="bi bi-arrow-left me-1"></i>${isPt ? "Voltar ao Meu Portal ALEC" : "Back to My ALEC Portal"}</button>
              </div>
            </div>
          ` : `
            ${!authCandidate ? `
              <div class="alert alert-info d-flex justify-content-between align-items-center flex-wrap gap-2 py-2 px-3 mb-3">
                <small><i class="bi bi-person-check-fill me-1"></i>${isPt ? "Já tem conta de estudante ALEC? Faça login para auto-preencher os seus dados." : "Already have an ALEC student account? Sign in to auto-fill your details."}</small>
                <button type="button" class="btn btn-sm btn-outline-primary" data-alec-login-for-exam="${esc(exam.key)}">${isPt ? "Iniciar Sessão" : "Sign In"}</button>
              </div>
            ` : ""}

            ${!examHasCompleteAnswerKey ? `
              <div class="alert alert-warning small mb-3" role="status">
                <i class="bi bi-exclamation-triangle-fill me-1"></i>${isPt
                  ? "Este exame ainda não tem um gabarito completo. Pode submeter as respostas, mas não será atribuída nem alterada qualquer nota até o gabarito estar configurado."
                  : "This exam does not yet have a complete answer key. You may submit answers, but no score will be assigned or changed until its key is configured."}
              </div>
            ` : ""}

            <form id="publicAlecExamForm">
              ${authCandidate ? `
                <div class="p-3 rounded-3 mb-4 border border-success border-opacity-50" style="background: rgba(16, 185, 129, 0.08);" data-alec-autofilled-banner>
                  <div class="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-2">
                    <span class="badge bg-success"><i class="bi bi-patch-check-fill me-1"></i>${isPt ? "Estudante Autenticado · Dados Auto-Preenchidos" : "Authenticated Student · Auto-Filled"}</span>
                    <small class="text-secondary">${esc(authCandidate.email)}</small>
                  </div>
                  <div class="row g-2 small">
                    <div class="col-12 col-md-6"><strong>${isPt ? "Nome:" : "Name:"}</strong> ${esc(authCandidate.nome_completo)}</div>
                    <div class="col-12 col-md-6"><strong>${isPt ? "Contacto:" : "Contact:"}</strong> ${esc(authCandidate.contacto || "—")}</div>
                    <div class="col-12 col-md-6"><strong>${isPt ? "Igreja:" : "Church:"}</strong> ${esc(authCandidate.church_name || "—")}</div>
                    <div class="col-12 col-md-6"><strong>${isPt ? "Célula:" : "Cell:"}</strong> ${esc(authCandidate.celula || "—")}</div>
                  </div>
                  <input type="hidden" name="user_id" value="${esc(authCandidate.user_id)}">
                  <input type="hidden" name="email" value="${esc(authCandidate.email)}">
                  <input type="hidden" name="nome_completo" value="${esc(authCandidate.nome_completo)}">
                  <input type="hidden" name="contacto" value="${esc(authCandidate.contacto)}">
                  <input type="hidden" name="church_id" value="${esc(authCandidate.church_id)}">
                  <input type="hidden" name="church_name" value="${esc(authCandidate.church_name)}">
                  <input type="hidden" name="celula" value="${esc(authCandidate.celula)}">
                </div>
              ` : `
                <div class="p-3 rounded-3 mb-4 border border-warning border-opacity-25" style="background: rgba(245, 196, 81, 0.06);">
                  <h5 class="fs-6 fw-bold mb-3"><i class="bi bi-person-badge text-warning me-2"></i>${isPt ? "Identificação do Candidato" : "Candidate Identification"}</h5>
                  <div class="row g-3">
                    <div class="col-12 col-md-6">
                      <label class="form-label small fw-semibold">${isPt ? "Nome Completo *" : "Full Name *"}</label>
                      <input type="text" name="nome_completo" class="form-control form-control-sm" required>
                    </div>
                    <div class="col-12 col-md-6">
                      <label class="form-label small fw-semibold">${isPt ? "Contacto / WhatsApp *" : "Contact / WhatsApp *"}</label>
                      <input type="text" name="contacto" class="form-control form-control-sm" required>
                    </div>
                    <div class="col-12 col-md-6">
                      <label class="form-label small fw-semibold">${isPt ? "Igreja *" : "Church *"}</label>
                      <select name="church_id" class="form-select form-select-sm" required>
                        <option value="">${isPt ? "Seleccione a igreja..." : "Select church..."}</option>
                        ${churches.map((c) => `<option value="${esc(c.id)}" data-name="${esc(c.name)}">${esc(c.name)}</option>`).join("")}
                      </select>
                    </div>
                    <div class="col-12 col-md-6">
                      <label class="form-label small fw-semibold">${isPt ? "Célula *" : "Cell *"}</label>
                      <input type="text" name="celula" class="form-control form-control-sm" required>
                    </div>
                  </div>
                </div>
              `}

              <div class="d-flex flex-column gap-3 mb-4">
                ${exam.questions.map((q) => `
                  <div class="p-3 rounded-3 border border-secondary border-opacity-25">
                    <div class="fw-semibold mb-2">${esc(q.title)}</div>
                    <div class="d-flex flex-column gap-2">
                      ${q.options.map((opt) => `
                        <label class="d-flex align-items-start gap-2 small" style="cursor:pointer;">
                          <input type="radio" class="form-check-input mt-1 flex-shrink-0" name="${esc(q.id)}" value="${esc(opt)}" required>
                          <span>${esc(opt)}</span>
                        </label>
                      `).join("")}
                    </div>
                  </div>
                `).join("")}
              </div>

              <div class="d-flex gap-2 flex-wrap">
                <button type="button" class="btn btn-outline-secondary py-2 px-4" data-alec-close-form>
                  <i class="bi bi-x-circle me-1"></i>${isPt ? "Cancelar" : "Cancel"}
                </button>
                <button type="submit" class="btn btn-ce-gold flex-grow-1 py-2 fw-bold">
                  <i class="bi bi-check2-circle me-2"></i>${isPt ? "Submeter Exame & Registar Nota na Pauta" : "Submit Exam & Record Score in Pauta"}
                </button>
              </div>
            </form>
          `}
        </div>
      </div>
    `;

    host.querySelectorAll("[data-alec-close-form]").forEach((btn) => {
      btn.addEventListener("click", () => closePublicAlecForm());
    });

    const captureExamDraft = () => {
      const f = host.querySelector("#publicAlecExamForm");
      if (!f) return null;
      const fd = new FormData(f);
      const answers = {};
      exam.questions.forEach((q) => {
        const val = fd.get(q.id);
        if (val) answers[q.id] = String(val);
      });
      return {
        nome_completo: f.querySelector('input[type="text"][name="nome_completo"]')?.value || "",
        contacto: f.querySelector('input[type="text"][name="contacto"]')?.value || "",
        church_id: f.querySelector('select[name="church_id"]')?.value || "",
        celula: f.querySelector('input[type="text"][name="celula"]')?.value || "",
        answers
      };
    };

    bindPublicFormToolbarEvents(host, () => {
      renderPublicAlecExamForm(examKey, resultObj, captureExamDraft());
    });

    if (examDraft && host.querySelector("#publicAlecExamForm")) {
      const f = host.querySelector("#publicAlecExamForm");
      const nInp = f.querySelector('input[type="text"][name="nome_completo"]');
      const pInp = f.querySelector('input[type="text"][name="contacto"]');
      const chSel = f.querySelector('select[name="church_id"]');
      const cInp = f.querySelector('input[type="text"][name="celula"]');
      if (nInp && examDraft.nome_completo) nInp.value = examDraft.nome_completo;
      if (pInp && examDraft.contacto) pInp.value = examDraft.contacto;
      if (chSel && examDraft.church_id) chSel.value = examDraft.church_id;
      if (cInp && examDraft.celula) cInp.value = examDraft.celula;
      if (examDraft.answers) {
        Object.entries(examDraft.answers).forEach(([qId, val]) => {
          f.querySelectorAll(`input[type="radio"][name="${qId}"]`).forEach((r) => {
            if (r.value === val) r.checked = true;
          });
        });
      }
    }

    host.querySelectorAll("[data-alec-return-portal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById("publicCellReportView")?.classList.add("d-none");
        document.getElementById("loginView")?.classList.add("d-none");
        document.getElementById("appView")?.classList.remove("d-none");
        if (typeof window.setRoute === "function") {
          window.location.hash = "#alecStudentPortal";
          window.setRoute("alecStudentPortal");
        }
      });
    });

    host.querySelectorAll("[data-alec-login-for-exam]").forEach((btn) => {
      btn.addEventListener("click", () => {
        try { sessionStorage.setItem("ce_alec_return_exam", btn.dataset.alecLoginForExam || ""); } catch (_) {}
        window.location.hash = "#login";
      });
    });

    const form = host.querySelector("#publicAlecExamForm");
    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const sel = form.querySelector('select[name="church_id"]');
        const chOpt = sel?.options?.[sel.selectedIndex];
        const candidate = {
          user_id: String(fd.get("user_id") || authCandidate?.user_id || "").trim(),
          email: String(fd.get("email") || authCandidate?.email || "").trim().toLowerCase(),
          nome_completo: String(fd.get("nome_completo") || authCandidate?.nome_completo || "").trim(),
          contacto: String(fd.get("contacto") || authCandidate?.contacto || "").trim(),
          church_id: String(fd.get("church_id") || authCandidate?.church_id || "").trim(),
          church_name: String(fd.get("church_name") || chOpt?.dataset?.name || chOpt?.textContent?.trim() || authCandidate?.church_name || "").trim(),
          celula: String(fd.get("celula") || authCandidate?.celula || "").trim()
        };
        const answers = {};
        exam.questions.forEach((q) => {
          answers[q.id] = String(fd.get(q.id) || "");
        });
        const res = recordAlecExamResult(exam, candidate, answers);
        renderPublicAlecExamForm(exam.key, res);
      });
    }
  }

  function renderAlecStudentPortalView() {
    const isPt = getLang() === "pt";
    const user = window.activeUser;
    if (!user) {
      return `<div class="panel glass-panel p-4 text-center"><p class="mb-0">${isPt ? "Inicie sessão para aceder ao Portal do Estudante ALEC." : "Please sign in to access the ALEC Student Portal."}</p></div>`;
    }

    let { registration, score } = findStudentAlecRecords(user);
    const candidateFallback = resolveLoggedInAlecCandidate() || {
      user_id: user.id || "",
      email: user.email || "",
      nome_completo: user.full_name || user.name || "Estudante ALEC",
      contacto: user.phone || "",
      church_id: user.church_id || "a1111111-1111-4111-8111-111111111101",
      church_name: user.church_name || "",
      celula: user.cell_name || ""
    };

    if (!registration && isAlecStudentUser(user)) {
      registration = registerAlecCandidateFromPublic(candidateFallback);
    }
    if (!score && (registration || isAlecStudentUser(user))) {
      score = findOrCreateAlecScoreRow(registration || candidateFallback);
    }

    const unlockedMap = getAlecUnlockedExams();
    const submissions = loadExamSubmissions().filter((s) => {
      const uName = normText(registration?.nome_completo || user.full_name || user.name || "");
      return normText(s.candidate_name) === uName || (user.phone && String(s.contacto || "").replace(/\D/g, "").endsWith(String(user.phone).replace(/\D/g, "").slice(-8)));
    });

    const lessonRows = ALEC_EXAMS_CATALOG.map((ex) => {
      const val = Number(score?.[ex.scoreField] || 0);
      const completed = val > 0;
      const unlocked = Boolean(unlockedMap[ex.key]);
      const latestSub = submissions.find((s) => s.exam_key === ex.key);
      const retakeReq = getLatestRetakeRequestForStudentExam(user, ex.key);
      return { exam: ex, scoreVal: val, completed, unlocked, latestSub, retakeReq };
    });

    const completedCount = lessonRows.filter((r) => r.completed).length;
    const progressPct = Math.round((completedCount / ALEC_EXAMS_CATALOG.length) * 100);
    const phase1Done = lessonRows.filter((r) => r.exam.phase === 1 && r.completed);
    const phase2Done = lessonRows.filter((r) => r.exam.phase === 2 && r.completed);
    const phase1Avg = phase1Done.length ? Math.round(phase1Done.reduce((s, r) => s + r.scoreVal, 0) / phase1Done.length) : 0;
    const phase2Avg = phase2Done.length ? Math.round(phase2Done.reduce((s, r) => s + r.scoreVal, 0) / phase2Done.length) : 0;
    const getExamMaxScore = (ex) => (ex?.phase === 2 ? 10 : 20);
    const getExamPassMin = (ex) => (ex?.phase === 2 ? 8 : 16);
    const allDoneRows = lessonRows.filter((r) => r.completed);
    const overallAvg = allDoneRows.length
      ? Math.round(allDoneRows.reduce((s, r) => s + (r.exam.phase === 2 ? r.scoreVal * 2 : r.scoreVal), 0) / allDoneRows.length)
      : 0;

    const fullName = registration?.nome_completo || user.full_name || user.name || "Estudante ALEC";
    const treatmentPrefix = normalizeTreatmentValue(registration?.tratamento || user.tratamento || user.title || "");
    const displayFullName = treatmentPrefix && !fullName.toLowerCase().startsWith(treatmentPrefix.toLowerCase())
      ? `${treatmentPrefix} ${fullName}`
      : fullName;
    const initials = fullName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "AL";
    const avatarUrl = user.avatar_url || user.photo_url || registration?.avatar_url || "";
    const stewardship = resolveMemberStewardshipProfile({
      user_id: user.id,
      member_id: registration?.member_id,
      email: user.email || registration?.email,
      phone: user.phone || registration?.contacto,
      nome_completo: fullName
    });
    const cellGroupDisplay = registration?.cell_group_name || user.cell_group_name || "";
    const statusLabel = score?.terminou || registration?.estado === "Concluído"
      ? (isPt ? "Concluído / Graduado" : "Completed / Graduated")
      : (isPt ? "Em Formação" : "In Training");

    const renderPhaseCards = (phaseNum) => {
      const rows = lessonRows.filter((r) => r.exam.phase === phaseNum);
      return `
        <div class="row g-3 mb-4">
          ${rows.map((r) => {
            const maxSc = getExamMaxScore(r.exam);
            const passMin = getExamPassMin(r.exam);
            const badgeClass = r.completed ? (r.scoreVal >= passMin ? "bg-success" : "bg-warning text-dark") : (r.unlocked ? "bg-primary" : "bg-secondary");
            const statusText = r.completed
              ? (r.scoreVal >= passMin ? (isPt ? "Aprovado" : "Passed") : (isPt ? "Realizado" : "Submitted"))
              : (r.unlocked ? (isPt ? "Exame Disponível" : "Exam Available") : (isPt ? "Aguardando Aula" : "Locked"));
            return `
              <div class="col-12 col-md-6">
                <div class="p-3 rounded-3 border ${r.completed ? "border-success border-opacity-50" : r.unlocked ? "border-warning border-opacity-50" : "border-secondary border-opacity-25"} h-100 d-flex flex-column justify-content-between gap-2">
                  <div>
                    <div class="d-flex justify-content-between align-items-center gap-2 mb-2">
                      <span class="badge bg-warning-subtle text-warning border border-warning border-opacity-25">${isPt ? `Fase ${r.exam.phase} · Aula ${r.exam.lesson}` : `Phase ${r.exam.phase} · Lesson ${r.exam.lesson}`}</span>
                      <span class="badge ${badgeClass}">${statusText}</span>
                    </div>
                    <h5 class="fs-6 fw-bold mb-1">${esc(isPt ? r.exam.titlePt : r.exam.titleEn)}</h5>
                    <small class="text-secondary d-block">${r.exam.questions.length} ${isPt ? "perguntas de escolha múltipla" : "multiple-choice questions"}</small>
                  </div>
                  <div class="pt-2 border-top border-secondary border-opacity-25 d-flex justify-content-between align-items-center flex-wrap gap-2">
                    ${r.completed ? `
                      <div>
                        <span class="fs-5 fw-bold ${r.scoreVal >= passMin ? "text-success" : "text-warning"}">${r.scoreVal} / ${maxSc}</span>
                        ${r.latestSub?.submitted_at ? `<small class="text-secondary ms-2">${esc(String(r.latestSub.submitted_at).slice(0, 10))}</small>` : ""}
                      </div>
                      ${r.retakeReq?.status === "approved"
                        ? `<a href="#alec-exam/${esc(r.exam.key)}" class="btn btn-sm btn-ce-gold fw-semibold"><i class="bi bi-unlock-fill me-1"></i>${isPt ? "Fazer Recorrência Agora" : "Take Retake Now"}</a>`
                        : r.retakeReq?.status === "pending"
                          ? `<span class="badge bg-info-subtle text-info border border-info border-opacity-50 py-2 px-2"><i class="bi bi-hourglass-split me-1"></i>${isPt ? "Recorrência Solicitada" : "Retake Requested"}</span>`
                          : `<button type="button" class="btn btn-sm btn-outline-warning" data-alec-request-retake="${esc(r.exam.key)}"><i class="bi bi-arrow-repeat me-1"></i>${isPt ? "Pedir Recorrência" : "Request Retake"}</button>`}
                    ` : r.unlocked ? `
                      <span class="small text-warning fw-semibold"><i class="bi bi-unlock-fill me-1"></i>${isPt ? "Pronto para realizar" : "Ready to take"}</span>
                      <a href="#alec-exam/${esc(r.exam.key)}" class="btn btn-sm btn-ce-gold fw-semibold" data-alec-start-exam="${esc(r.exam.key)}"><i class="bi bi-pencil-square me-1"></i>${isPt ? "Fazer Exame Agora" : "Take Exam Now"}</a>
                    ` : `
                      <span class="small text-secondary"><i class="bi bi-lock-fill me-1"></i>${isPt ? "Disponível após a aula ser liberada" : "Unlocks after class is released"}</span>
                    `}
                  </div>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      `;
    };

    const mustChangePassword = Boolean(user?.metadata?.must_change_password || user?.must_change_password);
    if (mustChangePassword) {
      setTimeout(() => openAlecCredentialResetModal(user), 120);
    } else if (user?.id && !user.__checkedMustChange) {
      user.__checkedMustChange = true;
      const sb = getSupabaseClient();
      if (sb?.from) {
        sb.from("users").select("metadata").eq("id", user.id).maybeSingle().then(({ data }) => {
          if (data?.metadata?.must_change_password) {
            user.must_change_password = true;
            user.metadata = { ...(user.metadata || {}), ...data.metadata };
            openAlecCredentialResetModal(user);
          }
        }).catch(() => {});
      }
    }
    if ((!registration || !score) && !window.__alecPortalHydrating) {
      window.__alecPortalHydrating = true;
      hydrateAlecFromSupabase().then(() => {
        window.__alecPortalHydrating = false;
        if (window.currentRoute === "alecStudentPortal" && typeof window.render === "function") {
          window.render();
        }
      }).catch(() => { window.__alecPortalHydrating = false; });
    }

    return `
      <div class="alec-student-portal" data-alec-student-portal>
        ${mustChangePassword ? `
          <div class="alert alert-warning d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
            <div>
              <i class="bi bi-shield-lock-fill me-2"></i>
              <strong>${isPt ? "Primeiro Acesso — Redefinição Obrigatória:" : "First Login — Credential Update Required:"}</strong>
              <span class="ms-1">${isPt ? "Actualize a sua palavra-passe padrão antes de continuar." : "Please update your default password before continuing."}</span>
            </div>
            <button type="button" class="btn btn-sm btn-warning fw-bold" onclick="window.CEAlecPublicForms?.openAlecCredentialResetModal?.(window.activeUser)">${isPt ? "Redefinir Agora" : "Update Now"}</button>
          </div>
        ` : ""}
        <!-- Student Profile Hero -->
        <section class="panel glass-panel p-4 mb-4">
          <div class="d-flex justify-content-between align-items-center flex-wrap gap-3">
            <div class="d-flex align-items-center gap-3">
              <div class="rounded-circle overflow-hidden d-flex align-items-center justify-content-center fw-bold fs-4 flex-shrink-0" style="width:68px;height:68px;background:linear-gradient(135deg,#f5c451,#d97706);color:#0f172a;">
                ${avatarUrl ? `<img src="${esc(avatarUrl)}" alt="${esc(fullName)}" style="width:100%;height:100%;object-fit:cover;">` : esc(initials)}
              </div>
              <div>
                <div class="d-flex align-items-center gap-2 flex-wrap mb-1">
                  <span class="badge bg-warning text-dark">ALEC · ${isPt ? "PORTAL DO ESTUDANTE" : "STUDENT PORTAL"}</span>
                  <span class="badge ${score?.terminou ? "bg-success" : "bg-info text-dark"}">${esc(statusLabel)}</span>
                  ${registration?.fez_escola_de_fundacao ? `<span class="badge bg-success-subtle text-success border border-success border-opacity-25"><i class="bi bi-book-fill me-1"></i>${isPt ? "Escola de Fundação" : "Foundation School"}</span>` : ""}
                </div>
                <h2 class="fs-4 fw-bold mb-1">${esc(displayFullName)}</h2>
                <div class="small text-secondary d-flex flex-wrap gap-3">
                  <span><i class="bi bi-building me-1 text-warning"></i>${esc(candidateFallback.church_name || "—")}</span>
                  ${cellGroupDisplay ? `<span><i class="bi bi-collection me-1 text-primary"></i>${isPt ? "Grupo:" : "Group:"} ${esc(cellGroupDisplay)}</span>` : ""}
                  <span><i class="bi bi-diagram-3 me-1 text-info"></i>${isPt ? "Célula:" : "Cell:"} ${esc(registration?.celula || candidateFallback.celula || "—")}</span>
                  ${registration?.nome_do_lider_de_celula ? `<span><i class="bi bi-person-badge me-1 text-success"></i>${isPt ? "Líder:" : "Leader:"} ${esc(registration.nome_do_lider_de_celula)}</span>` : ""}
                  <span><i class="bi bi-envelope me-1"></i>${esc(user.email || registration?.email || "—")}</span>
                </div>
              </div>
            </div>
            <div class="d-flex gap-2 flex-wrap">
              <button type="button" class="btn btn-sm btn-outline-warning" data-open-universal-profile><i class="bi bi-person-gear me-1"></i>${isPt ? "Editar Perfil & Senha" : "Edit Profile & Password"}</button>
            </div>
          </div>

          <!-- Ministry & Stewardship Record (Read-Only from Database) -->
          <div class="row g-2 mt-3 pt-3 border-top border-secondary border-opacity-25 small" data-alec-student-stewardship>
            <div class="col-6 col-md-3">
              <div class="p-2 rounded-3 border border-secondary border-opacity-25">
                <span class="text-secondary d-block" style="font-size:0.72rem;"><i class="bi bi-book me-1"></i>${isPt ? "Escola de Fundação" : "Foundation School"}</span>
                <strong class="${stewardship.foundationCompleted || registration?.fez_escola_de_fundacao ? "text-success" : ""}">${esc(registration?.fez_escola_de_fundacao && !stewardship.foundationCompleted ? (isPt ? "Concluída" : "Completed") : stewardship.foundationLabel)}</strong>
              </div>
            </div>
            <div class="col-6 col-md-3">
              <div class="p-2 rounded-3 border border-secondary border-opacity-25">
                <span class="text-secondary d-block" style="font-size:0.72rem;"><i class="bi bi-droplet-half me-1"></i>${isPt ? "Baptismo" : "Baptism"}</span>
                <strong class="${stewardship.isBaptized || registration?.baptized ? "text-success" : ""}">${esc(stewardship.isBaptized || registration?.baptized ? (isPt ? "Sim" : "Yes") : (isPt ? "Não Confirmado" : "Not Confirmed"))}</strong>
              </div>
            </div>
            <div class="col-6 col-md-3">
              <div class="p-2 rounded-3 border border-secondary border-opacity-25">
                <span class="text-secondary d-block" style="font-size:0.72rem;"><i class="bi bi-stars me-1"></i>${isPt ? "Parceiro" : "Partner"}</span>
                <strong class="${stewardship.isPartner || registration?.is_partner ? "text-success" : ""}">${esc(stewardship.isPartner || registration?.is_partner ? (isPt ? "Sim" : "Yes") : (isPt ? "Não Confirmado" : "Not Confirmed"))}</strong>
              </div>
            </div>
            <div class="col-6 col-md-3">
              <div class="p-2 rounded-3 border border-secondary border-opacity-25">
                <span class="text-secondary d-block" style="font-size:0.72rem;"><i class="bi bi-cash-coin me-1"></i>${isPt ? "Dizimista" : "Tither"}</span>
                <strong class="${stewardship.isTither || registration?.is_tither ? "text-success" : ""}">${esc(stewardship.isTither || registration?.is_tither ? (isPt ? "Sim" : "Yes") : (isPt ? "Não Confirmado" : "Not Confirmed"))}</strong>
              </div>
            </div>
          </div>

          <!-- Progress Bar -->
          <div class="mt-4 pt-3 border-top border-secondary border-opacity-25">
            <div class="d-flex justify-content-between align-items-center mb-1">
              <span class="small fw-semibold"><i class="bi bi-graph-up-arrow text-warning me-1"></i>${isPt ? "Progresso da Formação ALEC" : "ALEC Course Progress"}</span>
              <span class="small fw-bold text-warning">${completedCount} / ${ALEC_EXAMS_CATALOG.length} ${isPt ? "aulas concluídas" : "lessons completed"} (${progressPct}%)</span>
            </div>
            <div class="progress" style="height: 10px;">
              <div class="progress-bar bg-warning" role="progressbar" style="width: ${progressPct}%;" aria-valuenow="${progressPct}" aria-valuemin="0" aria-valuemax="100"></div>
            </div>
          </div>
        </section>

        <!-- Student KPIs -->
        <div class="row g-3 mb-4">
          <div class="col-6 col-lg-3">
            <div class="panel glass-panel p-3 h-100">
              <small class="text-secondary text-uppercase fw-semibold d-block mb-1">${isPt ? "Aulas Concluídas" : "Completed Lessons"}</small>
              <div class="fs-3 fw-bold text-warning">${completedCount}/${ALEC_EXAMS_CATALOG.length}</div>
              <small class="text-secondary">${progressPct}% ${isPt ? "completo" : "complete"}</small>
            </div>
          </div>
          <div class="col-6 col-lg-3">
            <div class="panel glass-panel p-3 h-100">
              <small class="text-secondary text-uppercase fw-semibold d-block mb-1">${isPt ? "Média Fase 1" : "Phase 1 Avg"}</small>
              <div class="fs-3 fw-bold ${phase1Avg >= 16 ? "text-success" : "text-info"}">${phase1Done.length ? `${phase1Avg} / 20` : "—"}</div>
              <small class="text-secondary">${phase1Done.length}/4 ${isPt ? "aulas avaliadas" : "lessons graded"}</small>
            </div>
          </div>
          <div class="col-6 col-lg-3">
            <div class="panel glass-panel p-3 h-100">
              <small class="text-secondary text-uppercase fw-semibold d-block mb-1">${isPt ? "Média Fase 2" : "Phase 2 Avg"}</small>
              <div class="fs-3 fw-bold ${phase2Avg >= 8 ? "text-success" : "text-info"}">${phase2Done.length ? `${phase2Avg} / 10` : "—"}</div>
              <small class="text-secondary">${phase2Done.length}/3 ${isPt ? "aulas avaliadas" : "lessons graded"}</small>
            </div>
          </div>
          <div class="col-6 col-lg-3">
            <div class="panel glass-panel p-3 h-100">
              <small class="text-secondary text-uppercase fw-semibold d-block mb-1">${isPt ? "Média Geral" : "Overall Avg"}</small>
              <div class="fs-3 fw-bold ${overallAvg >= 14 ? "text-success" : "text-warning"}">${allDoneRows.length ? `${overallAvg} / 20` : "—"}</div>
              <small class="text-secondary">${score?.faixa_certificado_pago ? (isPt ? "Faixa/Cert.: Pago" : "Sash/Cert.: Paid") : (isPt ? "Faixa/Cert.: Pendente" : "Sash/Cert.: Pending")}</small>
            </div>
          </div>
        </div>

        <!-- Phase 1 & Phase 2 Curriculum + Direct Exam Links -->
        <section class="panel glass-panel p-4 mb-4">
          <h4 class="fs-5 fw-bold mb-3"><i class="bi bi-1-circle-fill text-warning me-2"></i>${isPt ? "Fase 1 — Fundamentos de Liderança (Aulas 1 a 4)" : "Phase 1 — Leadership Foundations (Lessons 1–4)"}</h4>
          ${renderPhaseCards(1)}

          <h4 class="fs-5 fw-bold mb-3 mt-2"><i class="bi bi-2-circle-fill text-info me-2"></i>${isPt ? "Fase 2 — Liderança Avançada (Aulas 1 a 3)" : "Phase 2 — Advanced Leadership (Lessons 1–3)"}</h4>
          ${renderPhaseCards(2)}
        </section>

        <!-- Grades Transcript Table -->
        <section class="panel glass-panel p-4">
          <h4 class="fs-5 fw-bold mb-3"><i class="bi bi-journal-check text-warning me-2"></i>${isPt ? "Boletim de Notas ALEC" : "ALEC Grades Transcript"}</h4>
          <div class="table-responsive">
            <table class="table table-hover align-middle mb-0">
              <thead>
                <tr>
                  <th>${isPt ? "Fase / Aula" : "Phase / Lesson"}</th>
                  <th>${isPt ? "Exame" : "Exam"}</th>
                  <th>${isPt ? "Estado" : "Status"}</th>
                  <th class="text-end">${isPt ? "Nota" : "Score"}</th>
                </tr>
              </thead>
              <tbody>
                ${lessonRows.map((r) => `
                  <tr>
                    <td><span class="badge bg-secondary-subtle text-body">F${r.exam.phase} · A${r.exam.lesson}</span></td>
                    <td class="fw-semibold">${esc(isPt ? r.exam.titlePt : r.exam.titleEn)}</td>
                    <td>${r.completed ? `<span class="badge ${r.scoreVal >= getExamPassMin(r.exam) ? "bg-success" : "bg-warning text-dark"}">${r.scoreVal >= getExamPassMin(r.exam) ? (isPt ? "Aprovado" : "Passed") : (isPt ? "Concluído" : "Completed")}</span>` : r.unlocked ? `<span class="badge bg-primary">${isPt ? "Disponível" : "Available"}</span>` : `<span class="badge bg-secondary">${isPt ? "Bloqueado" : "Locked"}</span>`}</td>
                    <td class="text-end fw-bold">${r.completed ? `${r.scoreVal} / ${getExamMaxScore(r.exam)}` : "—"}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    `;
  }

  function openAlecCredentialResetModal(userObj) {
    const user = userObj || window.activeUser;
    if (!user) return;
    const mustChange = Boolean(user?.metadata?.must_change_password || user?.must_change_password);
    if (!mustChange) return;
    if (document.getElementById("alecCredentialResetModal")) return;
    const isPt = getLang() === "pt";
    const modalEl = document.createElement("div");
    modalEl.id = "alecCredentialResetModal";
    modalEl.className = "modal fade";
    modalEl.tabIndex = -1;
    modalEl.innerHTML = `
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content ops-modal">
          <div class="modal-header border-secondary border-opacity-25">
            <div>
              <h5 class="modal-title fw-bold mb-0"><i class="bi bi-shield-lock-fill text-warning me-2"></i>${isPt ? "Redefinir Credenciais de Acesso" : "Update Your Access Credentials"}</h5>
              <small class="text-secondary">${isPt ? "Por segurança, defina a sua nova palavra-passe (e email, se desejar) no primeiro acesso." : "For security, set your new password (and optional email) on first login."}</small>
            </div>
          </div>
          <form id="alecCredentialResetForm">
            <div class="modal-body d-flex flex-column gap-3">
              <div id="alecResetCredError" class="alert alert-danger py-2 small d-none mb-0"></div>
              <div>
                <label class="form-label small fw-semibold">${isPt ? "Email / Username de Acesso" : "Login Email / Username"}</label>
                <input type="email" class="form-control" id="alecResetEmailInput" value="${esc(user.email || "")}" required>
              </div>
              <div>
                <label class="form-label small fw-semibold">${isPt ? "Nova Palavra-passe (mín. 6 caracteres)" : "New Password (min. 6 chars)"}</label>
                <input type="password" class="form-control" id="alecResetPasswordInput" minlength="6" placeholder="••••••••" required>
              </div>
              <div>
                <label class="form-label small fw-semibold">${isPt ? "Confirmar Nova Palavra-passe" : "Confirm New Password"}</label>
                <input type="password" class="form-control" id="alecResetPasswordConfirmInput" minlength="6" placeholder="••••••••" required>
              </div>
            </div>
            <div class="modal-footer border-secondary border-opacity-25">
              <button type="submit" id="alecResetSubmitBtn" class="btn btn-ce-gold fw-bold w-100">
                <i class="bi bi-check2-circle me-1"></i>${isPt ? "Guardar Novas Credenciais" : "Save New Credentials"}
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
    document.body.appendChild(modalEl);
    const bsModal = window.bootstrap?.Modal
      ? new window.bootstrap.Modal(modalEl, { backdrop: "static", keyboard: false })
      : null;
    const form = modalEl.querySelector("#alecCredentialResetForm");
    const errEl = modalEl.querySelector("#alecResetCredError");
    const btn = modalEl.querySelector("#alecResetSubmitBtn");
    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      errEl?.classList.add("d-none");
      const newEmail = String(modalEl.querySelector("#alecResetEmailInput")?.value || "").trim().toLowerCase();
      const pw1 = String(modalEl.querySelector("#alecResetPasswordInput")?.value || "");
      const pw2 = String(modalEl.querySelector("#alecResetPasswordConfirmInput")?.value || "");
      if (!newEmail || !newEmail.includes("@")) {
        if (errEl) { errEl.textContent = isPt ? "Introduza um email válido." : "Enter a valid email."; errEl.classList.remove("d-none"); }
        return;
      }
      if (pw1.length < 6) {
        if (errEl) { errEl.textContent = isPt ? "A palavra-passe deve ter pelo menos 6 caracteres." : "Password must be at least 6 characters."; errEl.classList.remove("d-none"); }
        return;
      }
      if (pw1 !== pw2) {
        if (errEl) { errEl.textContent = isPt ? "As palavras-passe não coincidem." : "Passwords do not match."; errEl.classList.remove("d-none"); }
        return;
      }
      if (btn) {
        btn.disabled = true;
        btn.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>${isPt ? "A guardar..." : "Saving..."}`;
      }
      try {
        const sb = getSupabaseClient();
        const emailChanged = newEmail !== String(user.email || "").trim().toLowerCase();
        if (sb?.auth?.updateUser) {
          const payload = emailChanged ? { password: pw1, email: newEmail } : { password: pw1 };
          const { error: authErr } = await sb.auth.updateUser(payload);
          if (authErr) throw authErr;
        } else if (window.CESupabase?.updatePassword) {
          const res = await window.CESupabase.updatePassword(pw1);
          if (res?.error) throw new Error(res.error);
        }
        const nextMeta = { ...(user.metadata || {}), must_change_password: false, credentials_updated_at: new Date().toISOString() };
        if (sb?.from) {
          await sb.from("users").update({
            ...(emailChanged ? { email: newEmail } : {}),
            metadata: nextMeta
          }).eq("id", user.id);
          if (emailChanged) {
            await sb.from("alec_registrations").update({ email: newEmail }).eq("user_id", user.id);
            await sb.from("alec_scores").update({ email: newEmail }).eq("user_id", user.id);
          }
        }
        user.must_change_password = false;
        user.metadata = nextMeta;
        if (emailChanged) user.email = newEmail;
        if (window.activeUser) {
          window.activeUser.must_change_password = false;
          window.activeUser.metadata = nextMeta;
          if (emailChanged) window.activeUser.email = newEmail;
        }
        try { localStorage.setItem("ce-auth-user", JSON.stringify(window.activeUser || user)); } catch (_) {}
        if (bsModal) bsModal.hide();
        modalEl.remove();
        if (typeof window.showToast === "function") {
          window.showToast(isPt ? "Credenciais actualizadas com sucesso!" : "Credentials updated successfully!", "success");
        }
      } catch (err) {
        if (errEl) {
          const rawMsg = String(err?.message || "");
          let friendlyMsg = rawMsg;
          if (isPt) {
            if (/different from the old password|same.*password/i.test(rawMsg)) {
              friendlyMsg = "A nova palavra-passe deve ser diferente da palavra-passe actual.";
            } else if (/at least 6 characters|password.*short|weak/i.test(rawMsg)) {
              friendlyMsg = "A palavra-passe deve ter pelo menos 6 caracteres.";
            } else if (/already.*registered|already.*exists|email.*taken/i.test(rawMsg)) {
              friendlyMsg = "Já existe um utilizador registado com este endereço de e-mail.";
            } else if (/invalid.*email|validate email/i.test(rawMsg)) {
              friendlyMsg = "O endereço de e-mail introduzido é inválido.";
            } else if (/session missing|jwt expired|refresh token/i.test(rawMsg)) {
              friendlyMsg = "A sua sessão expirou. Por favor, inicie sessão novamente.";
            } else if (/rate limit|security purposes.*after/i.test(rawMsg)) {
              friendlyMsg = "Por motivos de segurança, aguarde alguns segundos antes de tentar novamente.";
            } else {
              friendlyMsg = "Não foi possível actualizar as credenciais. Verifique os dados e tente novamente.";
            }
          } else if (!friendlyMsg) {
            friendlyMsg = "Error updating credentials.";
          }
          errEl.textContent = friendlyMsg;
          errEl.classList.remove("d-none");
        }
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = `<i class="bi bi-check2-circle me-1"></i>${isPt ? "Guardar Novas Credenciais" : "Save New Credentials"}`;
        }
      }
    });
    if (bsModal) bsModal.show();
    else modalEl.classList.add("show", "d-block");
  }

  function openAlecAnswerKeyModal(examKey) {
    const isPt = getLang() === "pt";
    const exam = ALEC_EXAMS_CATALOG.find((e) => e.key === examKey);
    if (!exam) return;
    const existing = document.getElementById("alecAnswerKeyModal");
    if (existing) existing.remove();
    const keysStore = getAnswerKeysStore();
    const currentKey = keysStore[exam.key] || {};

    const modalEl = document.createElement("div");
    modalEl.id = "alecAnswerKeyModal";
    modalEl.className = "modal fade";
    modalEl.tabIndex = -1;
    modalEl.innerHTML = `
      <div class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
        <div class="modal-content ops-modal">
          <div class="modal-header border-secondary border-opacity-25">
            <div>
              <h5 class="modal-title fw-bold mb-0"><i class="bi bi-key-fill text-warning me-2"></i>${isPt ? "Gabarito (Respostas Correctas)" : "Answer Key"} — ${esc(isPt ? exam.titlePt : exam.titleEn)}</h5>
              <small class="text-secondary">${isPt ? "Seleccione a resposta correcta de cada questão para correcção automática na Pauta." : "Select the correct option for each question for automatic grading into Pauta ALEC."}</small>
            </div>
            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body">
            <form id="alecAnswerKeyForm" class="d-flex flex-column gap-3">
              ${exam.questions.map((q) => `
                <div class="p-3 rounded-3 border border-secondary border-opacity-25">
                  <div class="fw-semibold small mb-2">${esc(q.title)}</div>
                  ${q.options.map((opt) => `
                    <label class="d-flex align-items-start gap-2 small mb-1" style="cursor:pointer;">
                      <input type="radio" class="form-check-input mt-1 flex-shrink-0" name="${esc(q.id)}" value="${esc(opt)}" ${currentKey[q.id] === opt ? "checked" : ""}>
                      <span>${esc(opt)}</span>
                    </label>
                  `).join("")}
                </div>
              `).join("")}
            </form>
          </div>
          <div class="modal-footer border-secondary border-opacity-25">
            <button type="button" class="btn btn-sm btn-outline-secondary" data-bs-dismiss="modal">${isPt ? "Cancelar" : "Cancel"}</button>
            <button type="button" id="saveAlecAnswerKeyBtn" class="btn btn-sm btn-ce-gold"><i class="bi bi-check2-circle me-1"></i>${isPt ? "Guardar Gabarito" : "Save Answer Key"}</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modalEl);
    const bsModal = window.bootstrap?.Modal ? new window.bootstrap.Modal(modalEl) : null;
    modalEl.querySelector("#saveAlecAnswerKeyBtn")?.addEventListener("click", () => {
      const form = modalEl.querySelector("#alecAnswerKeyForm");
      const fd = new FormData(form);
      const map = {};
      exam.questions.forEach((q) => {
        const val = String(fd.get(q.id) || "").trim();
        if (val) map[q.id] = val;
      });
      saveAnswerKeyForExam(exam.key, map);
      if (typeof window.showToast === "function") window.showToast(isPt ? "Gabarito guardado com sucesso!" : "Answer key saved!", "success");
      if (bsModal) bsModal.hide();
    });
    modalEl.addEventListener("hidden.bs.modal", () => modalEl.remove());
    if (bsModal) bsModal.show();
  }

  function openAlecPublicLinksModal() {
    const isPt = getLang() === "pt";
    const existing = document.getElementById("alecPublicLinksModal");
    if (existing) existing.remove();
    const regUrl = getRegistrationPublicUrl();
    const keysStore = getAnswerKeysStore();

    const modalEl = document.createElement("div");
    modalEl.id = "alecPublicLinksModal";
    modalEl.className = "modal fade";
    modalEl.tabIndex = -1;
    modalEl.innerHTML = `
      <div class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
        <div class="modal-content ops-modal">
          <div class="modal-header border-secondary border-opacity-25">
            <div>
              <h5 class="modal-title fw-bold mb-0"><i class="bi bi-link-45deg text-warning me-2"></i>${isPt ? "Links Públicos ALEC (Inscrição & Exames)" : "ALEC Public Links (Registration & Exams)"}</h5>
              <small class="text-secondary">${isPt ? "Partilhe estes links com os candidatos — inscrições e notas entram directamente na Pauta ALEC." : "Share these links with candidates — registrations and exam scores flow directly into Pauta ALEC."}</small>
            </div>
            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body">
            <!-- Public Registration Card -->
            <div class="p-3 rounded-3 border border-warning border-opacity-50 mb-4">
              <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                <div>
                  <span class="badge bg-warning text-dark mb-1">${isPt ? "AUTO-INSCRIÇÃO" : "SELF-REGISTRATION"}</span>
                  <h6 class="fw-bold mb-0">${isPt ? "Formulário Público de Inscrição ALEC" : "Public ALEC Candidate Registration Form"}</h6>
                </div>
                <div class="d-flex gap-1 flex-wrap">
                  <button type="button" class="btn btn-sm btn-ce-gold" data-alec-copy-url="${esc(regUrl)}"><i class="bi bi-clipboard me-1"></i>${isPt ? "Copiar Link" : "Copy Link"}</button>
                  <a class="btn btn-sm btn-outline-success" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent((isPt ? "Inscrição ALEC — preencha o formulário aqui: " : "ALEC Registration — complete the form here: ") + regUrl)}"><i class="bi bi-whatsapp me-1"></i>WhatsApp</a>
                  <a class="btn btn-sm btn-outline-info" target="_blank" rel="noopener" href="${esc(regUrl)}"><i class="bi bi-box-arrow-up-right"></i></a>
                </div>
              </div>
              <code class="small d-block text-truncate">${esc(regUrl)}</code>
            </div>

            <!-- 7 Native ALEC Exams -->
            <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
              <h6 class="fw-bold text-uppercase small text-secondary mb-0"><i class="bi bi-journal-check text-info me-1"></i>${isPt ? "Exames Online ALEC & Liberação de Aulas" : "ALEC Online Exams & Class Release"}</h6>
              <small class="text-secondary">${isPt ? "Active o interruptor quando a aula for dada para liberar o exame no Portal do Estudante." : "Toggle on after each class to unlock the exam in the Student Portal."}</small>
            </div>
            <div class="d-flex flex-column gap-2">
              ${ALEC_EXAMS_CATALOG.map((ex) => {
                const exUrl = getExamPublicUrl(ex.key);
                const keyCount = Object.keys(keysStore[ex.key] || {}).length;
                const unlocked = isAlecExamUnlocked(ex.key);
                return `
                  <div class="p-3 rounded-3 border border-secondary border-opacity-25 d-flex justify-content-between align-items-center flex-wrap gap-2">
                    <div class="min-w-0">
                      <div class="fw-bold">${esc(isPt ? ex.titlePt : ex.titleEn)} <span class="badge bg-secondary-subtle text-body ms-1">${ex.questions.length} Q</span></div>
                      <small class="text-secondary d-block">${isPt ? "Coluna na Pauta:" : "Pauta Column:"} <code>${esc(ex.scoreField)}</code> · ${isPt ? "Gabarito:" : "Answer Key:"} <strong>${keyCount}/${ex.questions.length}</strong></small>
                    </div>
                    <div class="d-flex align-items-center gap-2 flex-wrap">
                      <div class="form-check form-switch mb-0 me-1" title="${isPt ? "Liberar exame no Portal do Estudante" : "Unlock exam in Student Portal"}">
                        <input class="form-check-input" type="checkbox" role="switch" id="alecRelease_${esc(ex.key)}" data-alec-toggle-release="${esc(ex.key)}" ${unlocked ? "checked" : ""}>
                        <label class="form-check-label small fw-semibold ${unlocked ? "text-success" : "text-secondary"}" for="alecRelease_${esc(ex.key)}" data-alec-release-label="${esc(ex.key)}">${unlocked ? (isPt ? "Liberado" : "Unlocked") : (isPt ? "Bloqueado" : "Locked")}</label>
                      </div>
                      <button type="button" class="btn btn-sm btn-outline-warning" data-alec-copy-url="${esc(exUrl)}"><i class="bi bi-clipboard me-1"></i>${isPt ? "Copiar" : "Copy"}</button>
                      <a class="btn btn-sm btn-outline-success" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent((isPt ? `${ex.titlePt} — aceda ao exame aqui: ` : `${ex.titleEn} — take the exam here: `) + exUrl)}"><i class="bi bi-whatsapp"></i></a>
                      <button type="button" class="btn btn-sm btn-outline-secondary" data-alec-edit-key="${esc(ex.key)}" title="${isPt ? "Configurar Gabarito" : "Configure Answer Key"}"><i class="bi bi-key-fill me-1"></i>${isPt ? "Gabarito" : "Key"}</button>
                      <a class="btn btn-sm btn-outline-info" target="_blank" rel="noopener" href="${esc(exUrl)}" title="${isPt ? "Abrir Exame" : "Open Exam"}"><i class="bi bi-box-arrow-up-right"></i></a>
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modalEl);
    const bsModal = window.bootstrap?.Modal ? new window.bootstrap.Modal(modalEl) : null;
    modalEl.addEventListener("change", (e) => {
      const toggle = e.target.closest("[data-alec-toggle-release]");
      if (toggle) {
        const key = toggle.dataset.alecToggleRelease;
        const checked = Boolean(toggle.checked);
        setAlecExamUnlocked(key, checked);
        const lbl = modalEl.querySelector(`[data-alec-release-label="${key}"]`);
        if (lbl) {
          lbl.textContent = checked ? (isPt ? "Liberado" : "Unlocked") : (isPt ? "Bloqueado" : "Locked");
          lbl.classList.toggle("text-success", checked);
          lbl.classList.toggle("text-secondary", !checked);
        }
        if (typeof window.showToast === "function") {
          window.showToast(checked ? (isPt ? "Exame liberado para os estudantes!" : "Exam unlocked for students!") : (isPt ? "Exame bloqueado para novos acessos." : "Exam locked."), "success");
        }
      }
    });
    modalEl.addEventListener("click", (e) => {
      const copyBtn = e.target.closest("[data-alec-copy-url]");
      if (copyBtn) {
        const url = copyBtn.dataset.alecCopyUrl;
        navigator.clipboard?.writeText(url).catch(() => {});
        if (typeof window.showToast === "function") window.showToast(isPt ? "Link copiado para a área de transferência!" : "Link copied to clipboard!", "success");
        return;
      }
      const keyBtn = e.target.closest("[data-alec-edit-key]");
      if (keyBtn) {
        openAlecAnswerKeyModal(keyBtn.dataset.alecEditKey);
      }
    });
    modalEl.addEventListener("hidden.bs.modal", () => modalEl.remove());
    if (bsModal) bsModal.show();
  }

  function handlePublicAlecHash() {
    const clean = String(window.location.hash || "").replace(/^#\/?/, "").trim();
    if (clean === "alec-register") {
      renderPublicAlecRegistrationForm(null);
      return true;
    }
    if (clean.startsWith("alec-exam/")) {
      const examKey = decodeURIComponent(clean.slice("alec-exam/".length));
      renderPublicAlecExamForm(examKey, null);
      return true;
    }
    return false;
  }

  document.addEventListener("click", async (e) => {
    if (e.target.closest("[data-open-alec-links-hub]")) {
      openAlecPublicLinksModal();
      return;
    }
    const reqBtn = e.target.closest("[data-alec-request-retake]");
    if (reqBtn) {
      const examKey = reqBtn.getAttribute("data-alec-request-retake");
      const isPt = getLang() === "pt";
      const reason = window.prompt(
        isPt
          ? "Indique brevemente o motivo do pedido de recorrência (opcional):"
          : "Briefly state the reason for requesting a retake (optional):",
        ""
      );
      if (reason === null) return; // cancelled
      reqBtn.disabled = true;
      const res = await requestAlecExamRetake(examKey, reason);
      if (res?.ok) {
        if (typeof window.showToast === "function") {
          window.showToast(isPt ? "Pedido de recorrência enviado para aprovação!" : "Retake request sent for approval!", "success");
        }
        if (window.location.hash.startsWith("#alec-exam/")) {
          renderPublicAlecExamForm(examKey, null);
        } else if (typeof window.setRoute === "function") {
          window.setRoute("alecStudentPortal");
        }
      } else {
        reqBtn.disabled = false;
      }
      return;
    }
    const approveBtn = e.target.closest("[data-alec-approve-retake]");
    if (approveBtn) {
      const reqId = approveBtn.getAttribute("data-alec-approve-retake");
      const isPt = getLang() === "pt";
      approveBtn.disabled = true;
      const res = await decideAlecRetakeRequest(reqId, "approved");
      if (res?.ok) {
        if (typeof window.showToast === "function") {
          window.showToast(isPt ? "Recorrência aprovada! O aluno já pode realizar o exame." : "Retake approved! Student can now retake the exam.", "success");
        }
        if (typeof window.renderRoute === "function") window.renderRoute();
        else if (typeof window.setRoute === "function" && window.activeRoute) window.setRoute(window.activeRoute);
      } else {
        approveBtn.disabled = false;
      }
      return;
    }
    const rejectBtn = e.target.closest("[data-alec-reject-retake]");
    if (rejectBtn) {
      const reqId = rejectBtn.getAttribute("data-alec-reject-retake");
      const isPt = getLang() === "pt";
      rejectBtn.disabled = true;
      const res = await decideAlecRetakeRequest(reqId, "rejected");
      if (res?.ok) {
        if (typeof window.showToast === "function") {
          window.showToast(isPt ? "Pedido de recorrência recusado." : "Retake request rejected.", "info");
        }
        if (typeof window.renderRoute === "function") window.renderRoute();
        else if (typeof window.setRoute === "function" && window.activeRoute) window.setRoute(window.activeRoute);
      } else {
        rejectBtn.disabled = false;
      }
    }
  });

  window.addEventListener("hashchange", () => {
    handlePublicAlecHash();
  });

  document.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => {
      void hydrateAlecFromSupabase();
      handlePublicAlecHash();
    }, 150);
  });

  window.CEAlecPublicForms = {
    ALEC_EXAMS_CATALOG,
    isPublicAlecRoute,
    handlePublicAlecHash,
    getRegistrationPublicUrl,
    getExamPublicUrl,
    getAlecUnlockedExams,
    isAlecExamUnlocked,
    setAlecExamUnlocked,
    loadRetakeRequests,
    canApproveAlecRetake,
    getLatestRetakeRequestForStudentExam,
    requestAlecExamRetake,
    decideAlecRetakeRequest,
    isAlecStudentUser,
    isAlecStudentOnly,
    findStudentAlecRecords,
    resolveLoggedInAlecCandidate,
    provisionAlecStudentAccount,
    enterAlecStudentSession,
    renderPublicAlecRegistrationForm,
    renderPublicAlecExamForm,
    renderAlecStudentPortalView,
    openAlecCredentialResetModal,
    openAlecPublicLinksModal,
    openAlecAnswerKeyModal,
    registerAlecCandidateFromPublic,
    recordAlecExamResult,
    closePublicAlecForm,
    resolveMemberStewardshipProfile,
    searchMembersForAlecAutocomplete,
    hydrateAlecFromSupabase,
    markAlecDeleted,
    syncAlecRegistrationToSupabase,
    syncAlecScoreToSupabase,
    syncAlecExamSubmissionToSupabase,
    syncAlecExamSettingsToSupabase
  };
})();
