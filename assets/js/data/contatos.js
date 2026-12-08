/* Trivento Experience — os CONTATOS de WhatsApp das faculdades (o app WhatsApp do celular: ui/celular-whatsapp.js).

   O número só existe aqui: o app monta a lista, a conversa e o link (https://wa.me/...) lendo desta lista.
     whatsapp  só dígitos, com o código do país e o DDD (ex.: 55 94 9 9134-4802 → '5594991344802')
     exibicao  como o número aparece na tela
     mensagem  o texto que já vem escrito quando a pessoa abre o WhatsApp
   Para pôr Lorena e Altamira, é só copiar o item e trocar os dados. */
(function () {
  'use strict';
  const DL = (window.DL = window.DL || {});

  const CONTATOS = [
    { id: 'canaa', nome: 'Faculdade de Canaã dos Carajás', unidade: 'Canaã dos Carajás – PA', whatsapp: '5594991344802', exibicao: '(94) 99134-4802',
      mensagem: 'Olá! Vim pelo Trivento Experience e quero saber mais sobre os cursos.' },
  ];

  // o link do WhatsApp com a mensagem pronta (no celular abre o app; no computador, o WhatsApp Web)
  const link = (c) => 'https://wa.me/' + String(c.whatsapp).replace(/\D/g, '') + (c.mensagem ? '?text=' + encodeURIComponent(c.mensagem) : '');

  DL.Contatos = { lista: CONTATOS, link };
})();
