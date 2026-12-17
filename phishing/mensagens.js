/* Trivento Experience — CAÇA AO PHISHING (ADS) · as MENSAGENS do jogo.

   Para pôr mais mensagens, é só copiar um item da lista MENSAGENS (e trocar o texto). Cada mensagem:
     fase     1 E-mail · 2 SMS · 3 WhatsApp · 4 QR Code · 5 Falso suporte
     de       o remetente (e-mail, número, contato, onde está o cartaz, de onde veio o alerta)
     texto    a mensagem, CURTA (até uns 90 caracteres: ela precisa caber no cartão que cai)
     link     (opcional) para onde o link ou o QR leva
     anexo    (opcional) o nome do arquivo anexado
     golpe    true = é golpe (o certo é REPORTAR) · false = é verdadeira (o certo é CONFIAR)
     sinais   (golpe) os sinais: { tipo, campo, trecho }. O TRECHO é copiado exatamente do campo ('de', 'texto',
              'link' ou 'anexo') e fica destacado em vermelho na explicação. Tipos: veja SINAIS abaixo.
     ok       (verdadeira) o que mostra que ela é confiável: { campo, trecho } (fica destacado em verde)
     dica     a frase curta que aparece na explicação: o que observar da próxima vez

   Todas as empresas, bancos, lojas, apps e faculdades daqui são INVENTADOS (Banco Aurora, Loja Pixel, Correio
   Rápido, Streamix, Rango Já, Fala Mais, Nuvem Azul, Faculdade Horizonte...). Não use marcas reais. */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {});

  // os sinais de golpe: o nome curto, a explicação (tela "Como jogar" e resumo final) e um exemplo
  const SINAIS = {
    dominio: { nome: 'Domínio estranho', texto: 'O endereço do remetente, do link ou de quem recebe o Pix não é o oficial.', exemplo: 'suporte@bancoaurora.com.br.xyz' },
    urgencia: { nome: 'Urgência', texto: 'Pressa para você não pensar: "em 1 hora", "só hoje", "ligue agora".', exemplo: 'Sua conta será bloqueada em 1 hora' },
    portugues: { nome: 'Erro de português', texto: 'Empresas sérias revisam o texto. Erros e falta de acento são um alerta.', exemplo: 'Voce foi sorteado, clik aqui' },
    dados: { nome: 'Pede senha, código ou Pix', texto: 'Ninguém sério pede senha, código de verificação, Pix ou dados do cartão por mensagem.', exemplo: 'Me passe o código que chegou por SMS' },
    premio: { nome: 'Prêmio bom demais', texto: 'Prêmio que você não pediu, desconto enorme ou "grátis" com taxa é isca.', exemplo: 'Você ganhou um celular novo!' },
    anexo: { nome: 'Anexo suspeito', texto: 'Arquivos que terminam em exe, apk ou zip, ou com nome duplo (fatura.pdf.exe), podem instalar vírus.', exemplo: 'fatura.pdf.exe' },
    numero: { nome: 'Contato novo ou desconhecido', texto: 'Um "parente" com número novo ou um "suporte" que procurou você: confirme por outro canal.', exemplo: 'Oi mãe, troquei de número!' },
  };

  // as fases: o canal, o nome e a velocidade (segundos que o cartão leva para cair até a cesta)
  const FASES = [
    { n: 1, canal: 'email', nome: 'E-mail', queda: 16, duplas: 0 },
    { n: 2, canal: 'sms', nome: 'SMS', queda: 14.5, duplas: 0 },
    { n: 3, canal: 'whats', nome: 'WhatsApp', queda: 13, duplas: 0.3 },
    { n: 4, canal: 'qr', nome: 'QR Code', queda: 12, duplas: 0.4 },
    { n: 5, canal: 'suporte', nome: 'Falso suporte', queda: 11, duplas: 0.5 },
  ];

  const MENSAGENS = [
    /* ---------------------------------------------------------------- FASE 1 · E-MAIL */
    { fase: 1, de: 'suporte@bancoaurora.com.br.xyz', texto: 'Detectamos um acesso incomum. Confirme seus dados para evitar o bloqueio.', link: 'bancoaurora.com.br.xyz/login', golpe: true,
      sinais: [{ tipo: 'dominio', campo: 'de', trecho: '.com.br.xyz' }, { tipo: 'dominio', campo: 'link', trecho: '.com.br.xyz' }, { tipo: 'dados', campo: 'texto', trecho: 'Confirme seus dados' }],
      dica: 'Leia o endereço até o fim: o domínio de verdade é o final. Aqui ele termina em ".xyz", não em ".com.br".' },
    { fase: 1, de: 'faturas@lojapixel.com.br', texto: 'Sua fatura de março já está disponível na área do cliente.', link: 'lojapixel.com.br/minha-conta', golpe: false,
      ok: [{ campo: 'de', trecho: '@lojapixel.com.br' }, { campo: 'link', trecho: 'lojapixel.com.br' }],
      dica: 'Remetente e link no domínio oficial, sem pressa e sem pedir dados: pode confiar.' },
    { fase: 1, de: 'premios@lojapixel-sorteio.net', texto: 'PARABÉNS! Você ganhou um celular novo. Pague só o frete de R$ 9,90.', link: 'lojapixel-sorteio.net/resgate', golpe: true,
      sinais: [{ tipo: 'premio', campo: 'texto', trecho: 'Você ganhou um celular novo' }, { tipo: 'dominio', campo: 'de', trecho: 'lojapixel-sorteio.net' }],
      dica: 'Prêmio que você não pediu, com uma taxinha para resgatar, é isca. E "lojapixel-sorteio.net" não é a Loja Pixel.' },
    { fase: 1, de: 'nfe@correiorapido.com.br', texto: 'Segue em anexo a nota fiscal da sua entrega.', anexo: 'nota-fiscal.pdf.exe', golpe: true,
      sinais: [{ tipo: 'anexo', campo: 'anexo', trecho: '.pdf.exe' }],
      dica: 'O que vale é a ÚLTIMA extensão: "nota-fiscal.pdf.exe" é um programa, não um PDF. O remetente pode ser falsificado.' },
    { fase: 1, de: 'naoresponda@correiorapido.com.br', texto: 'Seu pedido saiu para entrega. Acompanhe pelo site com o código do pedido.', link: 'correiorapido.com.br/rastreio', golpe: false,
      ok: [{ campo: 'de', trecho: '@correiorapido.com.br' }, { campo: 'link', trecho: 'correiorapido.com.br' }],
      dica: 'Aviso de entrega do domínio oficial, sem pedir nada: é verdadeiro.' },
    { fase: 1, de: 'seguranca@bancoaurora.com.br', texto: 'Sua senha expira hoje. Responda este e-mail com a sua senha atual.', golpe: true,
      sinais: [{ tipo: 'dados', campo: 'texto', trecho: 'Responda este e-mail com a sua senha atual' }, { tipo: 'urgencia', campo: 'texto', trecho: 'expira hoje' }],
      dica: 'Nenhum banco pede a sua senha por e-mail, nem vindo de um endereço que parece o oficial.' },
    { fase: 1, de: 'atendimento@streamix-conta.com', texto: 'Pagamento recusado! Atualize o cartao pra nao perder seu acesso.', link: 'streamix-conta.com/pagar', golpe: true,
      sinais: [{ tipo: 'portugues', campo: 'texto', trecho: 'cartao pra nao' }, { tipo: 'dados', campo: 'texto', trecho: 'Atualize o cartao' }, { tipo: 'dominio', campo: 'de', trecho: 'streamix-conta.com' }],
      dica: 'Falta de acento e "pra" num aviso de empresa são alerta. E o domínio oficial do Streamix é streamix.com.br.' },
    { fase: 1, de: 'contato@streamix.com.br', texto: 'Novidades da semana: 5 séries novas chegaram ao seu catálogo.', link: 'streamix.com.br/novidades', golpe: false,
      ok: [{ campo: 'de', trecho: '@streamix.com.br' }, { campo: 'link', trecho: 'streamix.com.br' }],
      dica: 'Propaganda comum, do domínio oficial e sem pedir dados: pode confiar.' },
    { fase: 1, de: 'compartilhar@nuvem-azul.co', texto: 'Um arquivo foi compartilhado com você: planilha de salários.', anexo: 'planilha_salarios.zip', golpe: true,
      sinais: [{ tipo: 'anexo', campo: 'anexo', trecho: '.zip' }, { tipo: 'dominio', campo: 'de', trecho: 'nuvem-azul.co' }],
      dica: 'Arquivo ".zip" de quem você não esperava pode esconder vírus. E o domínio da Nuvem Azul é nuvemazul.com.br.' },
    { fase: 1, de: 'secretaria@horizonte.edu.br', texto: 'Lembrete: a prova de Algoritmos é na sexta, às 19h, na Sala 4.', golpe: false,
      ok: [{ campo: 'de', trecho: '@horizonte.edu.br' }, { campo: 'texto', trecho: 'prova de Algoritmos' }],
      dica: 'Informação útil, sem link, sem pressa e sem pedir nada: é verdadeira.' },

    /* ---------------------------------------------------------------- FASE 2 · SMS */
    { fase: 2, de: '(11) 98432-1177', texto: 'Correio Rápido: sua encomenda está retida. Pague a taxa de R$ 4,90 ainda hoje.', link: 'crr-entregas.top/taxa', golpe: true,
      sinais: [{ tipo: 'dominio', campo: 'link', trecho: 'crr-entregas.top' }, { tipo: 'dados', campo: 'texto', trecho: 'Pague a taxa' }, { tipo: 'urgencia', campo: 'texto', trecho: 'ainda hoje' }],
      dica: 'Empresa de verdade não manda SMS de um celular comum com link ".top". Confira o pedido no site oficial.' },
    { fase: 2, de: 'Banco Aurora', texto: 'Banco Aurora: compra de R$ 32,50 aprovada no cartão final 4421.', golpe: false,
      ok: [{ campo: 'texto', trecho: 'compra de R$ 32,50 aprovada' }],
      dica: 'Só informa, sem link e sem pedir nada. Na dúvida, confira no app oficial do banco.' },
    { fase: 2, de: 'Banco Aurora', texto: 'Seu código de verificação é 482913. Um atendente vai ligar e pedir este código.', golpe: true,
      sinais: [{ tipo: 'dados', campo: 'texto', trecho: 'Um atendente vai ligar e pedir este código' }],
      dica: 'O código de verificação é só seu. Se alguém "do banco" pedir, é golpe, mesmo que o SMS pareça oficial.' },
    { fase: 2, de: 'Banco Aurora', texto: 'Banco Aurora: seu código de acesso é 482913. Não compartilhe com ninguém.', golpe: false,
      ok: [{ campo: 'texto', trecho: 'Não compartilhe com ninguém' }],
      dica: 'SMS de código que avisa para não compartilhar é o padrão dos serviços sérios.' },
    { fase: 2, de: '(21) 99120-4455', texto: 'Voce foi sorteado no Rango Ja! Resgate seus R$ 500 agora.', link: 'rangoja-premios.com', golpe: true,
      sinais: [{ tipo: 'premio', campo: 'texto', trecho: 'Voce foi sorteado' }, { tipo: 'portugues', campo: 'texto', trecho: 'Voce' }, { tipo: 'dominio', campo: 'link', trecho: 'rangoja-premios.com' }],
      dica: 'Sorteio que você não entrou, sem acento e com link estranho: três sinais de uma vez.' },
    { fase: 2, de: 'Fala Mais', texto: 'Sua linha sera cancelada em 1 hora. Regularize agora no link.', link: 'falamais-pag.xyz', golpe: true,
      sinais: [{ tipo: 'urgencia', campo: 'texto', trecho: 'em 1 hora' }, { tipo: 'dominio', campo: 'link', trecho: 'falamais-pag.xyz' }, { tipo: 'portugues', campo: 'texto', trecho: 'sera' }],
      dica: 'Prazo curtíssimo serve para você não pensar. Operadora avisa com dias de antecedência e pelo app.' },
    { fase: 2, de: 'Fala Mais', texto: 'Fala Mais: sua fatura de R$ 59,90 vence dia 10. Pague pelo app oficial.', golpe: false,
      ok: [{ campo: 'texto', trecho: 'Pague pelo app oficial' }],
      dica: 'Lembrete sem link, mandando você ao app oficial: é verdadeiro.' },
    { fase: 2, de: 'Loja Pixel', texto: 'Loja Pixel: seu pedido foi cancelado. Confirme o CPF e o cartão no link.', link: 'lojapixeI.com.br/ajuda', golpe: true,
      sinais: [{ tipo: 'dominio', campo: 'link', trecho: 'lojapixeI' }, { tipo: 'dados', campo: 'texto', trecho: 'Confirme o CPF e o cartão' }],
      dica: 'Olhe letra por letra: "lojapixeI" troca o L minúsculo por um i MAIÚSCULO. Parece igual, mas é outro site.' },
    { fase: 2, de: 'Rango Já', texto: 'Rango Já: seu pedido saiu para entrega. Chega em uns 25 minutos.', golpe: false,
      ok: [{ campo: 'de', trecho: 'Rango Já' }, { campo: 'texto', trecho: 'seu pedido saiu para entrega' }],
      dica: 'Aviso de um pedido que você fez, sem link e sem pedir nada: pode confiar.' },
    { fase: 2, de: '(31) 98877-0021', texto: 'Prefeitura: IPTU com 90% de desconto só hoje! Pague por Pix na chave 31988770021.', golpe: true,
      sinais: [{ tipo: 'urgencia', campo: 'texto', trecho: 'só hoje' }, { tipo: 'premio', campo: 'texto', trecho: '90% de desconto' }, { tipo: 'dados', campo: 'texto', trecho: 'Pague por Pix na chave 31988770021' }],
      dica: 'Órgão público não cobra imposto por Pix para o celular de uma pessoa, e não dá 90% de desconto "só hoje".' },

    /* ---------------------------------------------------------------- FASE 3 · WHATSAPP */
    { fase: 3, de: '+55 11 97766-1020', texto: 'Oi mãe, troquei de número! Salva esse. Preciso pagar um boleto urgente, me faz um Pix?', golpe: true,
      sinais: [{ tipo: 'numero', campo: 'texto', trecho: 'troquei de número' }, { tipo: 'dados', campo: 'texto', trecho: 'me faz um Pix' }, { tipo: 'urgencia', campo: 'texto', trecho: 'urgente' }],
      dica: 'Número novo pedindo dinheiro: ligue para o número ANTIGO da pessoa antes de qualquer Pix.' },
    { fase: 3, de: 'Mãe', texto: 'Filho, chego às 19h. Compra pão quando voltar?', golpe: false,
      ok: [{ campo: 'de', trecho: 'Mãe' }, { campo: 'texto', trecho: 'Compra pão quando voltar?' }],
      dica: 'Contato salvo de sempre, assunto do dia a dia, sem pedir dinheiro nem link.' },
    { fase: 3, de: 'Tia Rosa', texto: 'Querido, tô sem acesso ao banco. Me empresta R$ 800 por Pix? Te devolvo amanhã.', golpe: true,
      sinais: [{ tipo: 'dados', campo: 'texto', trecho: 'Me empresta R$ 800 por Pix?' }],
      dica: 'Contas de WhatsApp são clonadas. Pedido de Pix fora do normal, mesmo de contato salvo: confirme ligando.' },
    { fase: 3, de: 'Turma de ADS', texto: 'Gente, o professor postou o material da aula no portal da faculdade.', golpe: false,
      ok: [{ campo: 'texto', trecho: 'no portal da faculdade' }],
      dica: 'Aviso do grupo da turma, sem link estranho e sem pedir nada: é verdadeiro.' },
    { fase: 3, de: '+55 21 96655-3030', texto: 'Olá! Sou da Loja Pixel. Você ganhou um vale de R$ 300! É só clicar.', link: 'lojapixel.promo-zap.com', golpe: true,
      sinais: [{ tipo: 'premio', campo: 'texto', trecho: 'Você ganhou um vale de R$ 300!' }, { tipo: 'dominio', campo: 'link', trecho: 'promo-zap.com' }],
      dica: '"lojapixel.promo-zap.com" é um site promo-zap.com: o nome da loja no começo é só disfarce.' },
    { fase: 3, de: '+55 11 3003-9090', texto: 'Banco Aurora aqui. Para cancelar a compra de R$ 2.400, me passe o código que chegou por SMS.', golpe: true,
      sinais: [{ tipo: 'dados', campo: 'texto', trecho: 'me passe o código que chegou por SMS' }, { tipo: 'numero', campo: 'de', trecho: '+55 11 3003-9090' }],
      dica: 'Banco não pede código de SMS por WhatsApp. Desligue e fale com o banco pelo app ou pelo número do cartão.' },
    { fase: 3, de: 'Vó Lúcia', texto: 'Bom dia! Olha a foto do bolo de aniversário que eu fiz. Ficou lindo!', golpe: false,
      ok: [{ campo: 'de', trecho: 'Vó Lúcia' }],
      dica: 'Conversa normal de família, sem pedir nada: pode confiar.' },
    { fase: 3, de: '+55 31 95544-7788', texto: 'Olha essa foto sua que tá circulando!! kkk', anexo: 'foto_sua.apk', golpe: true,
      sinais: [{ tipo: 'anexo', campo: 'anexo', trecho: '.apk' }, { tipo: 'numero', campo: 'de', trecho: '+55 31 95544-7788' }],
      dica: 'Foto não termina em ".apk": isso é um aplicativo que pode tomar conta do celular. Não abra.' },
    { fase: 3, de: 'Pai', texto: 'Cheguei no trabalho. Depois te ligo, bom dia!', golpe: false,
      ok: [{ campo: 'de', trecho: 'Pai' }],
      dica: 'Mensagem comum de um contato salvo: é verdadeira.' },
    { fase: 3, de: 'Primo Léo', texto: 'Vota na minha filha no concurso? Só me mandar o código de 6 dígitos que vai chegar.', golpe: true,
      sinais: [{ tipo: 'dados', campo: 'texto', trecho: 'me mandar o código de 6 dígitos' }],
      dica: 'Esse "código" é o de ativação do seu WhatsApp. Quem tiver ele clona a sua conta.' },

    /* ---------------------------------------------------------------- FASE 4 · QR CODE (de = onde está o QR) */
    { fase: 4, de: 'Cartaz no ponto de ônibus', texto: 'Wi-Fi grátis da cidade! Leia o QR e entre com CPF e senha do banco.', link: 'wifi-gratis.click/login', golpe: true,
      sinais: [{ tipo: 'dados', campo: 'texto', trecho: 'CPF e senha do banco' }, { tipo: 'dominio', campo: 'link', trecho: 'wifi-gratis.click' }],
      dica: 'Wi-Fi não precisa da senha do seu banco. Antes de digitar qualquer coisa, olhe o endereço que o QR abriu.' },
    { fase: 4, de: 'Mesa do Rango Já', texto: 'Veja o cardápio pelo QR Code.', link: 'rangoja.com.br/cardapio', golpe: false,
      ok: [{ campo: 'link', trecho: 'rangoja.com.br' }],
      dica: 'QR de cardápio que abre o site oficial e não pede dados: pode confiar.' },
    { fase: 4, de: 'Adesivo colado no parquímetro', texto: 'Pague o estacionamento pelo QR.', link: 'parking-pay.biz/pix', golpe: true,
      sinais: [{ tipo: 'dominio', campo: 'link', trecho: 'parking-pay.biz' }],
      dica: 'Golpistas colam um QR falso por cima do verdadeiro. Antes de pagar, confira o endereço e o recebedor.' },
    { fase: 4, de: 'Boleto da Loja Pixel', texto: 'Pague com Pix pelo QR do boleto.', link: 'Recebedor: Loja Pixel LTDA · R$ 129,90', golpe: false,
      ok: [{ campo: 'link', trecho: 'Loja Pixel LTDA' }],
      dica: 'Antes de pagar, o Pix mostra quem recebe. Recebedor e valor certos: pode pagar.' },
    { fase: 4, de: 'Boleto que chegou por e-mail', texto: 'Pague com Pix pelo QR do boleto.', link: 'Recebedor: Marcos P. Silva · R$ 129,90', golpe: true,
      sinais: [{ tipo: 'dominio', campo: 'link', trecho: 'Marcos P. Silva' }],
      dica: 'Boleto da loja com Pix para uma PESSOA é boleto adulterado. Confira o recebedor antes de confirmar.' },
    { fase: 4, de: 'Panfleto na faculdade', texto: 'Ganhe 1 ano de Streamix grátis! Leia o QR e cadastre o seu cartão.', link: 'streamix-gratis.online', golpe: true,
      sinais: [{ tipo: 'premio', campo: 'texto', trecho: '1 ano de Streamix grátis' }, { tipo: 'dados', campo: 'texto', trecho: 'cadastre o seu cartão' }, { tipo: 'dominio', campo: 'link', trecho: 'streamix-gratis.online' }],
      dica: '"Grátis" que pede o cartão e abre um site ".online" que não é o oficial: golpe.' },
    { fase: 4, de: 'Cartaz da Faculdade Horizonte', texto: 'Inscrições para a monitoria pelo portal do aluno.', link: 'horizonte.edu.br/monitoria', golpe: false,
      ok: [{ campo: 'link', trecho: 'horizonte.edu.br' }],
      dica: 'Cartaz oficial que leva ao portal da faculdade: pode confiar.' },
    { fase: 4, de: 'QR colado no caixa eletrônico', texto: 'Atualização obrigatória! Leia o QR em até 10 min ou o cartão será bloqueado.', link: 'bancoaurora.atualiza-app.com', golpe: true,
      sinais: [{ tipo: 'urgencia', campo: 'texto', trecho: 'em até 10 min' }, { tipo: 'dominio', campo: 'link', trecho: 'atualiza-app.com' }],
      dica: '"bancoaurora.atualiza-app.com" pertence a atualiza-app.com. O nome do banco no começo é só disfarce.' },
    { fase: 4, de: 'Embalagem do Correio Rápido', texto: 'Rastreie a sua encomenda pelo QR.', link: 'correiorapido.com.br/rastreio', golpe: false,
      ok: [{ campo: 'link', trecho: 'correiorapido.com.br' }],
      dica: 'QR impresso na embalagem, levando ao site oficial: é verdadeiro.' },
    { fase: 4, de: 'Cartaz de show', texto: 'Baixe o seu ingresso pelo QR!', anexo: 'ingresso.apk', golpe: true,
      sinais: [{ tipo: 'anexo', campo: 'anexo', trecho: '.apk' }],
      dica: 'Ingresso não é aplicativo. QR que baixa um ".apk" pode instalar vírus no celular.' },

    /* ---------------------------------------------------------------- FASE 5 · FALSO SUPORTE TÉCNICO */
    { fase: 5, de: 'Pop-up de um site', texto: 'SEU COMPUTADOR ESTÁ INFECTADO! Ligue agora: 0800 555 0199', link: 'suporte-tecnico-24h.info', golpe: true,
      sinais: [{ tipo: 'urgencia', campo: 'texto', trecho: 'Ligue agora' }, { tipo: 'dominio', campo: 'link', trecho: 'suporte-tecnico-24h.info' }],
      dica: 'Um site não consegue ver vírus no seu computador. Alerta com telefone para ligar é golpe: feche a aba.' },
    { fase: 5, de: 'Atualizações do sistema', texto: 'Há atualizações disponíveis. Instale quando for conveniente.', golpe: false,
      ok: [{ campo: 'texto', trecho: 'quando for conveniente' }],
      dica: 'Vem do próprio sistema, sem pressa, sem telefone e sem cobrar nada: pode confiar.' },
    { fase: 5, de: 'Pop-up "Antivírus Escudo"', texto: '5 vírus encontrados! Baixe o limpador agora mesmo.', anexo: 'limpador_pc.exe', golpe: true,
      sinais: [{ tipo: 'anexo', campo: 'anexo', trecho: '.exe' }, { tipo: 'urgencia', campo: 'texto', trecho: 'agora mesmo' }],
      dica: 'O "limpador" é o próprio vírus. Antivírus de verdade fica instalado, não aparece num pop-up do navegador.' },
    { fase: 5, de: 'Chat "Suporte Nuvem Azul"', texto: 'Para resolver, instale o acesso remoto e me diga o código que aparece.', golpe: true,
      sinais: [{ tipo: 'dados', campo: 'texto', trecho: 'me diga o código' }, { tipo: 'numero', campo: 'de', trecho: 'Chat "Suporte Nuvem Azul"' }],
      dica: 'Nunca dê acesso remoto a quem procurou você primeiro: com ele, a pessoa controla o seu computador.' },
    { fase: 5, de: 'Nuvem Azul', texto: 'Seu armazenamento está 90% cheio. Veja os planos no site.', link: 'nuvemazul.com.br/planos', golpe: false,
      ok: [{ campo: 'link', trecho: 'nuvemazul.com.br' }],
      dica: 'Aviso comum, com link do domínio oficial e sem pressa: é verdadeiro.' },
    { fase: 5, de: 'ti@horizonte-suporte.net', texto: 'Sua caixa de e-mail será desativada hoje. Confirme usuário e senha.', link: 'horizonte-edu.webmail-login.net', golpe: true,
      sinais: [{ tipo: 'dominio', campo: 'de', trecho: 'horizonte-suporte.net' }, { tipo: 'dados', campo: 'texto', trecho: 'Confirme usuário e senha' }, { tipo: 'urgencia', campo: 'texto', trecho: 'desativada hoje' }],
      dica: 'A TI de verdade escreve de @horizonte.edu.br e nunca pede a sua senha.' },
    { fase: 5, de: 'ti@horizonte.edu.br', texto: 'Aviso: o portal fica em manutenção no sábado, das 8h às 12h.', golpe: false,
      ok: [{ campo: 'de', trecho: '@horizonte.edu.br' }],
      dica: 'Aviso da TI pelo domínio oficial, sem link e sem pedir nada: pode confiar.' },
    { fase: 5, de: 'Ligação "Banco Aurora"', texto: 'Detectamos fraude. Para proteger, transfira seu saldo para a conta segura.', golpe: true,
      sinais: [{ tipo: 'dados', campo: 'texto', trecho: 'transfira seu saldo para a conta segura' }],
      dica: 'Não existe "conta segura". Banco nunca pede para você transferir o seu dinheiro. Desligue.' },
    { fase: 5, de: 'App Banco Aurora', texto: 'Novo acesso no seu celular. Foi você? Se não foi, bloqueie pelo app.', golpe: false,
      ok: [{ campo: 'de', trecho: 'App Banco Aurora' }, { campo: 'texto', trecho: 'bloqueie pelo app' }],
      dica: 'Notificação do app oficial, mandando agir pelo próprio app: é verdadeira.' },
    { fase: 5, de: 'Pop-up no navegador', texto: 'Navegador BLOQUEADO por atividade ilegal! Pague R$ 200 para liberar.', golpe: true,
      sinais: [{ tipo: 'dados', campo: 'texto', trecho: 'Pague R$ 200 para liberar' }, { tipo: 'urgencia', campo: 'texto', trecho: 'BLOQUEADO' }],
      dica: 'Ninguém bloqueia o navegador por "atividade ilegal" e pede pagamento. Feche a aba (ou o navegador).' },
  ];

  DL.PhishingMensagens = { SINAIS, FASES, MENSAGENS };
})();
