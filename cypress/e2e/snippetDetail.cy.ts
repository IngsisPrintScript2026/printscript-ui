import '../support/commands';
import { BACKEND_URL } from "../support/constants";
import { FakeSnippetStore } from "../../src/utils/mock/fakeSnippetStore";
import {
  AUTH0_USERNAME,
  AUTH0_PASSWORD
} from "../support/constants";

describe('Add snippet tests (LOCAL + Auth0)', () => {

  const fakeStore = new FakeSnippetStore();
  const snippet = fakeStore.listSnippetDescriptors()[0];

  beforeEach(() => {
    cy.loginToAuth0(AUTH0_USERNAME, AUTH0_PASSWORD);

    cy.intercept('POST', '**/snippet/filter*').as('getSnippets');
    cy.intercept('GET', '**/snippet/*').as('getSnippetById');
    cy.intercept('PUT', '**/snippet/*/share').as('shareSnippet');
    cy.intercept('POST', '**/snippet/*/interactive').as('runSnippet');
    cy.intercept('GET', '**/rules/format*').as('formatSnippet');
    cy.intercept('PUT', '**/snippet/*/update/text').as('saveSnippet');
    cy.intercept('DELETE', '**/snippet/*').as('deleteSnippet');
    cy.intercept('GET', '**/users*').as('getUsers');

    cy.visit('/');

    cy.wait('@getSnippets');

    cy.get('[data-testid^="snippet-row-"]')
        .first()
        .click();

    cy.wait('@getSnippetById');
  });

  // US #7: the search never lists the Cypress user itself, so share with the
  // first user the modal lists when it opens and search them by name.
  let shareWith: string;
  const shareWithSomeone = (pickUser: boolean) => {
    cy.get('[data-testid="snippet-share-button"]').click();
    if (pickUser) {
      cy.wait('@getUsers').its('response.body.users').then((users: { name: string }[]) => {
        expect(users, 'another user to share with').to.not.be.empty;
        shareWith = users[0].name;
      });
    }
    cy.then(() => {
      cy.contains("Type the user's name").parent().find('input').clear().type(shareWith, { delay: 20 });
      cy.contains('[role="listbox"] [role="option"]', shareWith, { timeout: 10000 }).click();
    });
    cy.contains('button', 'Share').click();
  };

  // ─────────────────────────────────────────
  // TESTS
  // ─────────────────────────────────────────

  it('Can share a snippet', () => {
    shareWithSomeone(true);

    // US #7: the first share is 200; sharing again with the same user is rejected (409)
    cy.wait('@shareSnippet').then(({ response }) => {
      expect(response?.statusCode).to.be.oneOf([200, 409]);
      if (response?.statusCode === 409) {
        cy.get('[data-testid="share-snippet-error"]')
            .should('contain.text', 'already has access');
      }
    });
  });

  it('Cannot share twice with the same user', () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      shareWithSomeone(attempt === 0);
      cy.wait('@shareSnippet');
      // A rejected share keeps the modal open with the reason: close it for the next attempt
      cy.get('body').then(($body) => {
        if ($body.find('[data-testid="share-snippet-error"]').length) {
          cy.contains('button', 'Cancel').click();
        }
      });
    }

    cy.get('@shareSnippet').its('response.statusCode').should('eq', 409);
  });

  it('Can run snippets', () => {
    cy.get('[data-testid="snippet-run-button"]').click();

    cy.wait('@runSnippet');

    cy.get('[data-testid="snippet-output"]')
        .should('exist');
  });

  it('Can format snippets', () => {
    cy.get('[data-testid="snippet-format-button"]').click();

    cy.wait('@formatSnippet');
  });

  it('Can save snippets', () => {
    cy.get('.npm__react-simple-code-editor__textarea')
        .filter(':visible')
        .should('have.length', 1)
        .click()
        .type('{selectall}{backspace}println(2);');

    cy.get('[data-testid="snippet-save-button"]')
        .should('not.be.disabled')
        .click();

    cy.wait('@saveSnippet')
        .its('response.statusCode')
        .should('eq', 200);
  });

  it('Can delete snippets', () => {
    cy.get('[data-testid="snippet-delete-button"]').click();

    cy.contains('button', 'Delete').click();

    cy.wait('@deleteSnippet')
        .its('response.statusCode')
        .should('eq', 200);
  });
});
