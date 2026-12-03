import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { fakeUser } from './helpers/user.js';

/**
 * OBJETIVO DO TESTE
 * ---------------------------------------------------------
 * Validar o fluxo principal do chat de ponta a ponta:
 *   1. Abrir a pagina do chat.
 *   2. Cadastrar um usuario (o formulario ja faz login automaticamente).
 *   3. Enviar a mensagem pedindo os 8 planetas em ordem de distancia do Sol.
 *   4. Aguardar e coletar a resposta gerada pela IA.
 *
 * O usuario NAO e removido (mantido para conferencia do historico).
 * Cada execucao cria um e-mail unico com numero aleatorio.
 */
const PERGUNTA =
  'Responda o nome dos 8 planetas em ordem de distância do Sol, ascendente.';

const PLANETAS = [
  'Mercúrio', 'Vênus', 'Terra', 'Marte',
  'Júpiter', 'Saturno', 'Urano', 'Netuno',
];

test.describe('Chat com IA - cadastro + mensagem', () => {
  test('cadastra usuario, envia a mensagem e recebe a resposta da IA', async ({ page }) => {
    const user = fakeUser();
    console.log(`Usuario de teste criado: ${user.email}`);

    // ---------- 1) Abre a pagina do chat ----------
    await page.goto('/');

    // Campo de mensagem: 'exact' evita casar com o botao "Enviar mensagem".
    const campoMensagem = page.getByLabel('Mensagem', { exact: true });
    await expect(campoMensagem).toBeVisible({ timeout: 15_000 });

    // ---------- 2) Cadastro ----------
    // O botao "Entrar" (topo direito / UserMenu) esta SEMPRE visivel quando
    // ninguem esta logado. Ele nao tem aria-label; o texto acessivel e "Entrar".
    const btnEntrar = page.getByRole('button', { name: 'Entrar', exact: true });
    await expect(btnEntrar).toBeVisible({ timeout: 10_000 });
    await btnEntrar.click();

    // O modal abre com role="dialog". Escopamos tudo DENTRO do modal para
    // nao confundir com o botao "Entrar" que fica fora dele.
    const modal = page.getByRole('dialog');
    await expect(modal).toBeVisible({ timeout: 10_000 });

    // Clica na aba "Criar conta" (e um botao com aria-pressed, nao o heading nem o submit).
    await modal.getByRole('button', { name: 'Criar conta', exact: true }).click();

    // Confirma a troca de modo: o campo Nome aparece so no cadastro.
    await expect(modal.getByLabel('Nome')).toBeVisible({ timeout: 5_000 });

    // Preenche os 3 campos do cadastro.
    await modal.getByLabel('Nome').fill(user.name);
    await modal.getByLabel('E-mail').fill(user.email);
    await modal.getByLabel('Senha').fill(user.password);

    // "Criar conta e entrar": chama register() + login() na mesma acao.
    await modal.getByRole('button', { name: 'Criar conta e entrar' }).click();

    // Depois do cadastro+login: o modal fecha e o UserMenu mostra o nome.
    await expect(modal).toBeHidden({ timeout: 25_000 });
    await expect(page.getByTitle(user.email)).toBeVisible({ timeout: 25_000 });

    // ---------- 3) Envia a mensagem para a IA ----------
    await expect(campoMensagem).toBeEnabled();
    await campoMensagem.fill(PERGUNTA);
    await page.getByRole('button', { name: 'Enviar mensagem' }).click();

    // A pergunta aparece na conversa DENTRO da bolha do usuario.
    // (getByText solto casaria tambem com o <h1> do titulo da conversa, que
    //  recebe a pergunta como titulo gerado pela IA -> strict mode violation.)
    const bolhaUsuario = page.locator('[data-testid="mensagem"][data-role="user"]');
    await expect(
      bolhaUsuario.locator('[data-testid="mensagem-conteudo"]').filter({ hasText: PERGUNTA }),
    ).toBeVisible({ timeout: 20_000 });

    // ---------- 4) Aguarda e coleta a resposta da IA ----------
    // A resposta da IA e a ULTIMA bolha com data-role="assistant".
    const respostaIa = page
      .locator('[data-testid="mensagem"][data-role="assistant"] [data-testid="mensagem-conteudo"]')
      .last();

    await expect(respostaIa).toBeVisible({ timeout: 120_000 });

    const textoResposta = (await respostaIa.innerText()).trim();
    expect(textoResposta.length).toBeGreaterThan(0);

    console.log('\n===== RESPOSTA DA IA =====\n' + textoResposta + '\n==========================\n');

    // Grava a resposta em arquivo como evidencia.
    fs.mkdirSync('e2e/reports', { recursive: true });
    fs.writeFileSync(
      'e2e/reports/resposta-ia.txt',
      `Usuario: ${user.email}\n\nPergunta: ${PERGUNTA}\n\nResposta da IA:\n${textoResposta}\n`,
      'utf8',
    );

    await page.screenshot({ path: 'e2e/reports/resposta-ia.png', fullPage: true });

    // ---------- 5) Valida a resposta ----------
    const respostaNormalizada = textoResposta.toLocaleLowerCase('pt-BR');
    const encontrados = PLANETAS.filter((p) =>
      respostaNormalizada.includes(p.toLocaleLowerCase('pt-BR')),
    );
    expect(
      encontrados,
      `A IA deveria citar os 8 planetas. Encontrados: ${encontrados.join(', ')}`,
    ).toHaveLength(8);
  });
});
