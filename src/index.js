
require('dotenv').config();

const {
    Client,
    GatewayIntentBits,
    PermissionsBitField
} = require('discord.js');

// =====================================
// CONFIGURAÇÕES FIXAS
// =====================================

const CARGO_MENCIONADO = '1488180990793875557';

const MENSAGEM = `
# *PRODUTO ON, 100% CONFIÁVEL!*

* PAGOU? = RECEBEU* 📦

<@&${CARGO_MENCIONADO}>
`;

// =====================================
// VARIÁVEIS OBRIGATÓRIAS
// =====================================

const VARIAVEIS = [
    'TOKEN',
    'OWNER_ID',
    'GUILD_ID',
    'CANAL_1',
    'CANAL_2',
    'CANAL_3',
    'CANAL_4',
    'CANAL_5',
    'CANAL_6',
    'CANAL_7',
    'CANAL_8',
    'CANAL_9'
];

for (const nome of VARIAVEIS) {
    if (!process.env[nome]?.trim()) {
        console.error(`ERRO: variável ${nome} não configurada.`);
        process.exit(1);
    }
}

// =====================================
// CONFIGURAÇÃO DOS CANAIS
// =====================================

const CANAIS = Array.from(
    { length: 9 },
    (_, i) => process.env[`CANAL_${i + 1}`]
);

const GUILD_ID = process.env.GUILD_ID;

// =====================================
// CLIENTE DISCORD
// =====================================

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds
    ]
});

// =====================================
// INICIALIZAÇÃO
// =====================================

client.once('ready', async () => {
    console.log('================================');
    console.log('BOT CONECTADO');
    console.log(`Nome: ${client.user.tag}`);
    console.log(`Servidor: ${GUILD_ID}`);
    console.log(`Canais configurados: ${CANAIS.length}`);
    console.log('================================');

    const guild = client.guilds.cache.get(GUILD_ID);

    if (!guild) {
        console.error('ERRO: servidor não encontrado.');
        return;
    }

    for (const canalId of CANAIS) {
        const canal = await guild.channels.fetch(canalId)
            .catch(() => null);

        if (!canal || !canal.isTextBased()) {
            console.error(`Canal inválido: ${canalId}`);
            continue;
        }

        const permissao = canal.permissionsFor(client.user);

        if (!permissao?.has([
            PermissionsBitField.Flags.ViewChannel,
            PermissionsBitField.Flags.SendMessages,
            PermissionsBitField.Flags.ManageMessages
        ])) {
            console.error(`Permissões insuficientes: ${canalId}`);
            continue;
        }

        console.log(`Canal validado: ${canalId}`);
    }

    console.log('Validação inicial concluída.');
});

// =====================================
// CONEXÃO
// =====================================

client.login(process.env.TOKEN).catch(error => {
    console.error('Erro ao conectar ao Discord:', error);
});
