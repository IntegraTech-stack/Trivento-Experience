/* Portado de DataLab/assets/js/problems-data.js: seis li??es est_* complete: lesson.
   Passos, checks e perguntas originais; sem carreira, ranking ou depend?ncias de dispositivos. */
(function () {
  const DL = window.DL = window.DL || {};
  DL.DataLabConsoleLessons = [
  {
    "id": "est_primeiro_acesso",
    "title": "Primeiro acesso ao {{dev.name}}",
    "summary": "Antes de mexer em qualquer servidor, reconheça a máquina: quem você é nela, o nome, o sistema e há quanto tempo está ligada.",
    "complete": "lesson",
    "steps": [
      {
        "text": "Veja com qual usuário você entrou.",
        "help": [
          "whoami"
        ],
        "check": {
          "ran": "cmd:whoami"
        }
      },
      {
        "text": "Veja o nome da máquina.",
        "help": [
          "hostname"
        ],
        "check": {
          "any": [
            {
              "ran": "cmd:hostname"
            },
            {
              "ran": "cmd:hostnamectl"
            }
          ]
        }
      },
      {
        "text": "Veja o sistema e a versão do kernel.",
        "help": [
          "uname"
        ],
        "cmd": "uname -a",
        "check": {
          "ran": "cmd:uname"
        }
      },
      {
        "text": "Veja há quanto tempo o servidor está ligado.",
        "help": [
          "uptime"
        ],
        "check": {
          "ran": "cmd:uptime"
        }
      }
    ]
  },
  {
    "id": "est_qual_ip",
    "title": "Qual é o IP do {{dev.name}}?",
    "summary": "Um colega precisa liberar o {{dev.name}} no firewall e pediu o IP dele. Confira no próprio servidor.",
    "complete": "lesson",
    "steps": [
      {
        "text": "Veja as interfaces e os endereços do servidor.",
        "help": [
          "ip-addr"
        ],
        "check": {
          "ran": "ip-show"
        }
      },
      {
        "type": "answer",
        "text": "Qual é o IP da eth0 do {{dev.name}}?",
        "help": [
          "ip-addr",
          "responder"
        ],
        "answer": {
          "accept": [
            "{{dev.ip}}"
          ],
          "normalize": "ip"
        }
      }
    ]
  },
  {
    "id": "est_gateway_internet",
    "title": "Teste do gateway e da internet · {{dev.name}}",
    "summary": "Checklist do turno: o servidor tem rota padrão, alcança o gateway e sai para a internet?",
    "complete": "lesson",
    "steps": [
      {
        "text": "Veja a tabela de rotas: existe uma rota padrão (default via …)?",
        "help": [
          "ip-route"
        ],
        "check": {
          "ran": "route-show"
        }
      },
      {
        "text": "Teste o gateway {{gw}}.",
        "help": [
          "ping"
        ],
        "cmd": "ping -c 3 {{gw}}",
        "check": {
          "ran": "ping-ok:{{gw}}"
        }
      },
      {
        "text": "Teste a saída para a internet (8.8.8.8).",
        "help": [
          "ping"
        ],
        "cmd": "ping -c 3 8.8.8.8",
        "check": {
          "ran": "ping-ok:8.8.8.8"
        }
      }
    ]
  },
  {
    "id": "est_uso_disco",
    "title": "Uso de disco do {{dev.name}}",
    "summary": "Relatório de capacidade: o gestor quer saber quanto do disco do {{dev.name}} já está ocupado.",
    "complete": "lesson",
    "steps": [
      {
        "text": "Veja o uso dos discos.",
        "help": [
          "df"
        ],
        "check": {
          "ran": "df"
        }
      },
      {
        "text": "Veja quanto ocupa a pasta de logs /var/log.",
        "help": [
          "du"
        ],
        "cmd": "du -sh /var/log",
        "check": {
          "ran": "du:/var/log"
        }
      },
      {
        "type": "answer",
        "text": "Quantos % do disco / do {{dev.name}} estão em uso?",
        "help": [
          "df",
          "responder"
        ],
        "answer": {
          "accept": [
            "{{disk}}"
          ],
          "normalize": "int",
          "tol": 1
        }
      }
    ]
  },
  {
    "id": "est_porta_servico",
    "title": "Em que porta o {{svc.name}} do {{dev.name}} escuta?",
    "summary": "A equipe de firewall vai liberar o {{svc.name}} do {{dev.name}} e precisa da porta exata. Pergunte ao próprio servidor.",
    "complete": "lesson",
    "steps": [
      {
        "text": "Liste as portas TCP em escuta com o processo de cada uma (o -p precisa de sudo).",
        "help": [
          "ss",
          "sudo"
        ],
        "cmd": "sudo ss -tlnp",
        "check": {
          "ran": "ss-procs"
        }
      },
      {
        "type": "answer",
        "text": "Em que porta o {{svc.name}} escuta?",
        "help": [
          "ss",
          "responder"
        ],
        "answer": {
          "accept": [
            "{{svc.port}}"
          ],
          "normalize": "int"
        }
      }
    ]
  },
  {
    "id": "est_tentativas_login",
    "title": "Quem tentou entrar no {{dev.name}}?",
    "summary": "O monitor acusou muitas tentativas de login por SSH no {{dev.name}}. Descubra de qual IP vêm as senhas erradas para a segurança bloquear.",
    "complete": "lesson",
    "steps": [
      {
        "text": "Veja as últimas linhas do log de autenticação (/var/log/auth.log).",
        "help": [
          "tail"
        ],
        "cmd": "tail -n 20 /var/log/auth.log",
        "check": {
          "any": [
            {
              "ran": "tail:/var/log/auth.log"
            },
            {
              "ran": "cat:/var/log/auth.log"
            }
          ]
        }
      },
      {
        "text": "Filtre só as senhas erradas (Failed password).",
        "help": [
          "grep"
        ],
        "cmd": "grep \"Failed password\" /var/log/auth.log",
        "check": {
          "ran": "grep-failed:/var/log/auth.log"
        }
      },
      {
        "type": "answer",
        "text": "De qual IP vem a maioria das tentativas?",
        "help": [
          "grep",
          "responder"
        ],
        "answer": {
          "accept": [
            "{{attacker}}"
          ],
          "normalize": "ip"
        }
      }
    ]
  }
];
})();
