import '../support/commands';
import { AUTH0_PASSWORD, AUTH0_USERNAME } from '../support/constants';
import { createSnippet, deleteSnippet, Headers, openSnippet, withAuth } from '../support/api';

// US #10: inputs are given while the snippet runs and outputs show as printed.
describe('Interactive execution (US 10)', () => {
  const name = `e2e-interactivo-${Date.now()}`;
  let headers: Headers;
  let snippetId: string;

  before(() => {
    cy.loginToAuth0(AUTH0_USERNAME, AUTH0_PASSWORD);
    cy.visit('/');
    withAuth((h) => {
      headers = h;
      createSnippet(h, name,
          'println("Arranca");\nconst nombre: string = readInput("Nombre?");\nprintln("Hola " + nombre);\n', '1.1')
          .then((id) => { snippetId = id; });
    });
  });

  after(() => {
    if (headers && snippetId) deleteSnippet(headers, snippetId);
  });

  it('asks for the input, takes it and prints the result', () => {
    cy.loginToAuth0(AUTH0_USERNAME, AUTH0_PASSWORD);
    cy.visit('/');
    openSnippet(name);

    cy.get('[data-testid="snippet-run-button"]').click();
    // The output printed before readInput shows before any input is given.
    cy.get('[data-testid="snippet-output"]', { timeout: 30000 }).should('contain.text', 'Arranca');
    cy.contains('Waiting for input', { timeout: 30000 }).scrollIntoView().should('be.visible');

    cy.get('[data-testid="snippet-execution-input"] input, input[data-testid="snippet-execution-input"]')
        .should('be.enabled')
        .type('Ana{enter}');
    cy.get('[data-testid="snippet-output"]', { timeout: 30000 }).should('contain.text', 'Hola Ana');
  });
});
