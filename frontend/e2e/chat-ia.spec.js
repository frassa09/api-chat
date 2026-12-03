import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { fakeUser } from './helpers/user.js';

/**
 * OBJETIVO DO TESTE
 * ---------------------------------------------------------
 * Validar o fluxo principal do chat de ponta a ponta:
 *   1. Cadastrar um usuário (que já faz login automaticamente).
 *   2. Abrir a página do chat.
 *   3. Enviar a mensagem pedindo os 8 planetas em ordem de distância do Sol.
 *   4. Aguardar e coletar a resposta gerada pela IA.
 *
 * O usuário NÃO é removido (mantido para conferência do histórico).
 * Cada execução cria um e-mail único com número aleatório.
 */
const PERGUNTA =
  'Responda o nome dos 8 planetas em ordem de distância do Sol, ascendente.';

// Nomes esperados (para validar a resposta)
const PLANETAS = [
  'Mercúrio', 'Vênus', 'Terra', 'Marte',
  'Júpiter', 'Saturno', 'Urano', 'Netuno',
];

test.describe('Chat com IA — cadastro + mensagem', () => {
  test('cadastra usuário, envia a mensagem e recebe a resposta da IA', async ({ page }) => {
    const user = fakeUser();
    console.log(`Usuário de teste criado: ${user.email}`);

    // ---------- 1) Abre a página do chat ----------
    await page.goto('/');

    // exact: true evita casar com o botão "Enviar mensagem" (que também tem a palavra "mensagem").
    const campoMensagem = page.getByLabel('Mensagem', { exact: true });
    await expect(campoMensagem).toBeVisible({ timeout: 15_000 });

    // ---------- 2) Cadastro (o formulário já faz login sozinho) ----------
    // Abre o AuthModal pelo botão "Entrar" do topo direito.
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();

    const modal = page.getByRole('dialog', { name: /entrar|criar conta/i });
    await expect(modal).toBeVisible();

    // Alterna para a aba "Criar conta".
    await modal.getByRole('button', { name: 'Criar conta' }).click();

    // Preenche os campos (labels acessíveis do AuthModal).
    await modal.getByLabel('Nome').fill(user.name);
    await modal.getByLabel('E-mail').fill(user.email);
    await modal.getByLabel('Senha').fill(user.password);

    // Botão "Criar conta e entrar": registra E faz login na mesma ação.
    await modal.getByRole('button', { name: 'Criar conta e entrar' }).click();

    // Modal fecha e o UserMenu mostra o nome do usuário logado.
    await expect(modal).toBeHidden({ timeout: 20_000 });
    await expect(page.getByTitle(user.email)).toBeVisible({ timeout: 20_000 });

    // ---------- 3) Envia a mensagem para a IA ----------
    await expect(campoMensagem).toBeEnabled();
    await campoMensagem.fill(PERGUNTA);
    await page.getByRole('button', { name: 'Enviar mensagem' }).click();

    // Eco da pergunta do usuário aparece na conversa (exact: evita ambiguidade com a bolha da IA).
    await expect(page.getByText(PERGUNTA, { exact: true })).toBeVisible({ timeout: 15_000 });

    // ---------- 4) Aguarda e coleta a resposta da IA ----------
    // A bolha da IA é a última <article> que NÃO é a mensagem do usuário
    // (a do usuário tem classe bg-[#7666ef] e texto igual à pergunta).
    const respostaIa = page
      .locator('article')
      .filter({ hasNotText: PERGUNTA })
      .locator('div.wrap-anywhere')
      .last();

    // Aguarda a IA responder: a bolha de resposta fica visível e não vazia.
    await expect(respostaIa).toBeVisible({ timeout: 90_000 });
    await expect(respostaIa).not.toBeEmpty();

    // Coleta o texto completo da resposta gerada pela IA.
    const textoResposta = (await respostaIa.innerText()).trim();
    console.log('\n===== RESPOSTA DA IA =====\n' + textoResposta + '\n==========================\n');

    // Grava a resposta em arquivo para mostrar/validar depois.
    fs.mkdirSync('e2e/reports', { recursive: true });
    fs.writeFileSync(
      'e2e/reports/resposta-ia.txt',
      `Usuário: ${user.email}\n\nPergunta: ${PERGUNTA}\n\nResposta da IA:\n${textoResposta}\n`,
      'utf8',
    );

    // Screenshot como evidência.
    await page.screenshot({ path: 'e2e/reports/resposta-ia.png', fullPage: true });

    // ---------- 5) Validações da resposta ----------
    await expect(respostaIa).not.toBeEmpty();

    // Confere se a IA citou os 8 planetas (case-insensitive).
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

