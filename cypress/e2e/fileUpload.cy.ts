import '../support/commands';
import { AUTH0_PASSWORD, AUTH0_USERNAME } from '../support/constants';
import { createSnippet, deleteSnippet, Headers, openSnippet, withAuth } from '../support/api';

// US #1 (create from a file) and US #2 (update from a file).
describe('Snippets from files (US 1 and 2)', () => {
  const ts = Date.now();
  const created: string[] = [];
  let headers: Headers;

  beforeEach(() => {
    cy.loginToAuth0(AUTH0_USERNAME, AUTH0_PASSWORD);
    cy.visit('/');
    withAuth((h) => { headers = h; });
  });

  after(() => {
    if (headers) created.forEach((id) => deleteSnippet(headers, id));
  });

  const upload = (fileName: string, content: string) => {
    cy.get('[data-testid="open-add-snippet-modal"]').click();
    cy.get('[data-testid="menu-upload-snippet"]').click();
    cy.get('[data-testid="upload-file-input"]')
        .selectFile({ contents: Cypress.Buffer.from(content), fileName }, { force: true });
  };

  it('US 1: creates a snippet from a valid file', () => {
    cy.intercept('POST', '**/snippet/create/**').as('create');
    upload(`e2e-archivo-${ts}.pisp`, 'println("desde un archivo");\n');

    cy.get('[data-testid="snippet-name-input"] input, input[data-testid="snippet-name-input"]')
        .should('have.value', `e2e-archivo-${ts}`);
    cy.get('[data-testid="save-snippet-button"]').click();

    cy.wait('@create').then(({ response }) => {
      expect(response?.statusCode).to.eq(200);
      created.push(response?.body.id);
    });
  });

  it('US 1: rejects an invalid file saying the rule, line and column', () => {
    cy.intercept('POST', '**/snippet/create/**').as('create');
    upload(`e2e-archivo-roto-${ts}.pisp`, 'let x: number = 5;\nprintln((x);\n');
    cy.get('[data-testid="save-snippet-button"]').click();

    cy.wait('@create').its('response.statusCode').should('be.gte', 400);
    cy.get('[data-testid="snippet-create-error"]')
        .should('be.visible')
        .invoke('text')
        .should('match', /line \d+, column \d+/i);
  });

  it('US 2: updates an existing snippet from a file', () => {
    const name = `e2e-actualizar-${ts}`;
    createSnippet(headers, name, 'println("version 1");\n').then((id) => {
      created.push(id);
      cy.visit('/');
      openSnippet(name);

      cy.intercept('PUT', '**/snippet/*/update/**').as('update');
      cy.get('[data-testid="snippet-upload-input"]')
          .selectFile({ contents: Cypress.Buffer.from('println("version 2");\n'), fileName: 'v2.pisp' },
              { force: true });

      cy.wait('@update').its('response.statusCode').should('eq', 200);
      cy.get('[data-testid="snippet-code-editor"]').should('contain.text', 'version 2');
    });
  });

  it('US 2, 4 and 6: the owner sees the language and edits every field, the name included', () => {
    const name = `e2e-renombrar-${ts}`;
    createSnippet(headers, name, 'println("hola");\n').then((id) => {
      created.push(id);
      cy.visit('/');
      openSnippet(name);

      cy.get('[data-testid="snippet-detail-language"]').should('contain.text', 'PrintScript');
      cy.intercept('PUT', '**/snippet/*/update/**').as('update');
      cy.get('[data-testid="snippet-detail-name"]').clear().type(`${name}-nuevo`);
      cy.get('[data-testid="snippet-detail-description"]').clear().type('renombrado');
      cy.get('[data-testid="snippet-save-button"]').click();

      cy.wait('@update').then(({ request, response }) => {
        expect(request.body).to.include({ name: `${name}-nuevo`, description: 'renombrado' });
        expect(response?.statusCode).to.eq(200);
      });
      cy.contains(`${name}-nuevo`).should('be.visible');
    });
  });
});
