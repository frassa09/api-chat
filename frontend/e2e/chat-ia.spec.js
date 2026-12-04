import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { fakeUser } from './helpers/user.js';

/**
 * OBJETIVO DO TESTE
 * ---------------------------------------------------------
 * Fluxo principal do chat, de ponta a ponta:
 *   1. Abre a pagina do chat.
 *   2. Cadastra um usuario (o formulario ja faz login automaticamente).
 *   3. Envia a mensagem pedindo os 8 planetas em ordem de distancia do Sol.
 *   4. Aguarda e coleta a resposta gerada pela IA.
 *
 * O usuario NAO e removido (fica para conferencia do historico).
 * Cada execucao cria um e-mail unico com numero aleatorio.
 */
const PERGUNTA =
  'Responda o nome dos 8 planetas em ordem de distância do Sol, ascendente.';

const PLANETAS = [
  'Mercúrio', 'Vênus', 'Terra', 'Marte',
  'Júpiter', 'Saturno', 'Urano', 'Netuno',
];

// Seletores estaveis (data-testid definidos no ChatPanel.jsx).
// ATENCAO: o backend grava o papel da resposta da IA como "ia"
// (Message.model.js -> ENUM('ia','user')), e o ChatPanel repassa esse valor
// para data-role. Por isso a bolha da IA e [data-role="ia"], NAO "assistant".
// Aceitamos os dois para o teste nao quebrar se o backend padronizar depois.
const SELETOR = {
  bolhas: '[data-testid="mensagem"]',
  conteudo: '[data-testid="mensagem-conteudo"]',
  usuario: '[data-testid="mensagem"][data-role="user"]',
  ia: '[data-testid="mensagem"][data-role="ia"], [data-testid="mensagem"][data-role="assistant"]',
};

test.describe('Chat com IA - cadastro + mensagem', () => {
  test('cadastra usuario, envia a mensagem e recebe a resposta da IA', async ({ page }) => {
    const user = fakeUser();
    console.log(`Usuario de teste criado: ${user.email}`);

    // ---------- 1) Abre a pagina do chat ----------
    await page.goto('/');

    // 'exact' evita casar com o botao "Enviar mensagem".
    const campoMensagem = page.getByLabel('Mensagem', { exact: true });
    await expect(campoMensagem).toBeVisible({ timeout: 15_000 });

    // ---------- 2) Cadastro (registra + loga numa acao) ----------
    const btnEntrar = page.getByRole('button', { name: 'Entrar', exact: true });
    await expect(btnEntrar).toBeVisible({ timeout: 10_000 });
    await btnEntrar.click();

    const modal = page.getByRole('dialog');
    await expect(modal).toBeVisible({ timeout: 10_000 });

    // Aba "Criar conta" (botao; 'exact' evita o titulo e o submit).
    await modal.getByRole('button', { name: 'Criar conta', exact: true }).click();
    await expect(modal.getByLabel('Nome')).toBeVisible({ timeout: 5_000 });

    await modal.getByLabel('Nome').fill(user.name);
    await modal.getByLabel('E-mail').fill(user.email);
    await modal.getByLabel('Senha').fill(user.password);

    await modal.getByRole('button', { name: 'Criar conta e entrar' }).click();

    // Modal fecha e o UserMenu (title=email) aparece no lugar do botao Entrar.
    await expect(modal).toBeHidden({ timeout: 25_000 });
    await expect(page.getByTitle(user.email)).toBeVisible({ timeout: 25_000 });

    // ---------- 3) Envia a mensagem para a IA ----------
    await expect(campoMensagem).toBeEnabled();
    await campoMensagem.fill(PERGUNTA);
    await page.getByRole('button', { name: 'Enviar mensagem' }).click();

    // A pergunta aparece DENTRO da bolha do usuario (o texto tambem vira o
    // titulo <h1> gerado pela IA, por isso NAO usamos getByText solto).
    const bolhaUsuario = page.locator(SELETOR.usuario);
    await expect(bolhaUsuario.locator(SELETOR.conteudo)).toHaveCount(1, { timeout: 25_000 });
    await expect(bolhaUsuario.locator(SELETOR.conteudo).first()).toContainText(PERGUNTA);

    // ---------- 4) Aguarda e coleta a resposta da IA ----------
    const bolhaIa = page.locator(SELETOR.ia);
    await expect(bolhaIa).toHaveCount(1, { timeout: 120_000 });

    const respostaIa = bolhaIa.locator(SELETOR.conteudo).last();
    await expect(respostaIa).toBeVisible({ timeout: 120_000 });

    const textoResposta = (await respostaIa.innerText()).trim();
    expect(textoResposta.length).toBeGreaterThan(0);

    console.log('\n===== RESPOSTA DA IA =====\n' + textoResposta + '\n==========================\n');

    // Evidencias.
    fs.mkdirSync('e2e/reports', { recursive: true });
    fs.writeFileSync(
      'e2e/reports/resposta-ia.txt',
      `Usuario: ${user.email}\n\nPergunta: ${PERGUNTA}\n\nResposta da IA:\n${textoResposta}\n`,
      'utf8',
    );
    await page.screenshot({ path: 'e2e/reports/resposta-ia.png', fullPage: true });

    // ---------- 5) Valida a resposta ----------
    const normalizada = textoResposta.toLocaleLowerCase('pt-BR');
    const encontrados = PLANETAS.filter((p) => normalizada.includes(p.toLocaleLowerCase('pt-BR')));
    expect(
      encontrados,
      `A IA deveria citar os 8 planetas. Encontrados: ${encontrados.join(', ')}`,
    ).toHaveLength(8);
  });
});
