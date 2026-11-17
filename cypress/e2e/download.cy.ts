import '../support/commands';
import { AUTH0_PASSWORD, AUTH0_USERNAME } from '../support/constants';
import { createSnippet, deleteSnippet, Headers, openSnippet, withAuth } from '../support/api';

// US #13: download the original and the formatted version.
describe('Download (US 13)', () => {
  const name = `e2e-descarga-${Date.now()}`;
  const content = 'let a:number=1;\nprintln(a);\n';
  const downloads = Cypress.config('downloadsFolder');
  let headers: Headers;
  let snippetId: string;

  before(() => {
    cy.loginToAuth0(AUTH0_USERNAME, AUTH0_PASSWORD);
    cy.visit('/');
    withAuth((h) => {
      headers = h;
      createSnippet(h, name, content).then((id) => { snippetId = id; });
    });
  });

  beforeEach(() => {
    cy.loginToAuth0(AUTH0_USERNAME, AUTH0_PASSWORD);
    cy.visit('/');
    openSnippet(name);
  });

  after(() => {
    if (headers && snippetId) deleteSnippet(headers, snippetId);
  });

  it('downloads the original exactly as written', () => {
    cy.get('[data-testid="snippet-download-button"]').click();
    cy.get('[data-testid="download-original"]').click();
    cy.readFile(`${downloads}/${name}.pisp`, { timeout: 20000 }).should('eq', content);
  });

  it('downloads the formatted version', () => {
    cy.get('[data-testid="snippet-download-button"]').click();
    cy.get('[data-testid="download-formatted"]').click();
    cy.readFile(`${downloads}/${name}-formatted.pisp`, { timeout: 30000 })
        .should('contain', 'println(a);')
        .and('contain', 'let a');
  });
});
