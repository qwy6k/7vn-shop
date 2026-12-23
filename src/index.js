
require('dotenv').config();

const fs = require('fs');
const path = require('path');

const {
    Client,
    GatewayIntentBits,
    PermissionsBitField
} = require('discord.js');

// CONFIGURAÇÕES

const OWNER_ID = process.env.OWNER_ID;
const GUILD_ID = process.env.GUILD_ID;

const CARGO_MENCIONADO = '1488180990793875557';

const MENSAGEM = `
# *PRODUTO ON, 100% CONFIÁVEL!*

* PAGOU? = RECEBEU* 📦

<@&${CARGO_MENCIONADO}>
`;

const INTERVALO = 20 * 60 * 1000;

const CANAIS = Array.from(
    { length: 9 },
    (_, i) => process.env[`CANAL_${i + 1}`]
);

const OBRIGATORIAS = [
    'TOKEN',
    'OWNER_ID',
    'GUILD_ID',
    ...Array.from(
        { length: 9 },
        (_, i) => `CANAL_${i + 1}`
    )
];

for (const nome of OBRIGATORIAS) {
    if (!process.env[nome]?.trim()) {
        console.error(`Variável ausente: ${nome}`);
        process.exit(1);
    }
}

// ARMAZENAMENTO

const DIRETORIO = '/data';
const ARQUIVO = path.join(DIRETORIO, 'mensagens.json');

if (!fs.existsSync(DIRETORIO)) {
    fs.mkdirSync(DIRETORIO, { recursive: true });
}

function carregarDados() {
    try {
        return JSON.parse(fs.readFileSync(ARQUIVO, 'utf8'));
    } catch {
        return {};
    }
}

function salvarDados(dados) {
    fs.writeFileSync(
        ARQUIVO,
        JSON.stringify(dados, null, 2)
    );
}

// CLIENTE

const client = new Client({
    intents: [GatewayIntentBits.Guilds]
});

let executando = false;

// INICIALIZAÇÃO

client.once('ready', async () => {
    console.log(`Conectado como ${client.user.tag}`);
    console.log(`Servidor autorizado: ${GUILD_ID}`);
    console.log(`Dono configurado: ${OWNER_ID}`);

    const guild = await client.guilds.fetch(GUILD_ID)
        .catch(() => null);

    if (!guild) {
        console.error('Servidor não encontrado.');
        return;
    }

    for (const id of CANAIS) {
        const canal = await guild.channels.fetch(id)
            .catch(() => null);

        if (!canal || !canal.isTextBased()) {
            console.error(`Canal inválido: ${id}`);
            continue;
        }

        const permissoes = canal.permissionsFor(client.user);

        if (!permissoes?.has([
            PermissionsBitField.Flags.ViewChannel,
            PermissionsBitField.Flags.SendMessages,
            PermissionsBitField.Flags.ManageMessages
        ])) {
            console.error(`Permissões insuficientes: ${id}`);
        } else {
            console.log(`Canal validado: ${id}`);
        }
    }

    console.log('Sistema de armazenamento iniciado.');
});

client.on('error', error => {
    console.error('Erro no Discord:', error);
});

client.login(process.env.TOKEN).catch(error => {
    console.error('Falha no login:', error);
});
