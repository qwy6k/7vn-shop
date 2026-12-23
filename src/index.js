
require('dotenv').config();

const fs = require('fs');
const path = require('path');

const {
    Client,
    GatewayIntentBits,
    PermissionsBitField
} = require('discord.js');

// CONFIGURAÇÕES

const MENSAGEM = `
# *PRODUTO ON, 100% CONFIÁVEL!*

* PAGOU? = RECEBEU* 📦
`;

const INTERVALO = 20 * 60 * 1000;

const GUILD_ID = process.env.GUILD_ID;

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

const ARQUIVO = '/data/mensagens.json';

function carregarDados() {
    try {
        return JSON.parse(
            fs.readFileSync(ARQUIVO, 'utf8')
        );
    } catch {
        return {};
    }
}

function salvarDados(dados) {
    const temporario = `${ARQUIVO}.tmp`;

    fs.writeFileSync(
        temporario,
        JSON.stringify(dados, null, 2)
    );

    fs.renameSync(temporario, ARQUIVO);
}

let dados = carregarDados();
let executando = false;

// CLIENTE

const client = new Client({
    intents: [GatewayIntentBits.Guilds]
});

// PUBLICAÇÃO

async function publicar() {
    if (executando) return;

    executando = true;

    try {
        const guild = await client.guilds.fetch(GUILD_ID);

        for (const canalId of CANAIS) {
            try {
                const canal = await guild.channels.fetch(canalId);

                if (!canal || !canal.isTextBased()) {
                    console.error(`Canal inválido: ${canalId}`);
                    continue;
                }

                const permissoes = canal.permissionsFor(client.user);

                if (!permissoes?.has([
                    PermissionsBitField.Flags.ViewChannel,
                    PermissionsBitField.Flags.SendMessages,
                    PermissionsBitField.Flags.ManageMessages
                ])) {
                    console.error(`Sem permissões: ${canalId}`);
                    continue;
                }

                const mensagemAnterior = dados[canalId];

                if (mensagemAnterior) {
                    const antiga = await canal.messages.fetch(
                        mensagemAnterior
                    ).catch(() => null);

                    if (antiga) {
                        await antiga.delete();
                    }
                }

                const nova = await canal.send({
                    content: MENSAGEM,
                    allowedMentions: {
                        parse: []
                    }
                });

                dados[canalId] = nova.id;
                salvarDados(dados);

                console.log(`Mensagem publicada: ${canalId}`);

            } catch (erro) {
                console.error(
                    `Erro no canal ${canalId}:`,
                    erro.message
                );
            }
        }

    } catch (erro) {
        console.error('Erro na publicação:', erro);
    } finally {
        executando = false;
    }
}

// INICIALIZAÇÃO

client.once('ready', async () => {
    console.log(`Bot conectado: ${client.user.tag}`);

    await publicar();

    setInterval(publicar, INTERVALO);

    console.log('Rotina automática iniciada.');
});

// ERROS

client.on('error', erro => {
    console.error('Erro Discord:', erro);
});

client.login(process.env.TOKEN).catch(erro => {
    console.error('Falha no login:', erro);
});
