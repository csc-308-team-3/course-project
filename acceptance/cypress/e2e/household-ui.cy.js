/* global cy, describe, it */

import { createChore, createHousehold, register } from '../fixtures.js';

function localDate() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

describe('Household onboarding acceptance', () => {
  it('joins by invite code and keeps membership on reload', () => {
    const name = 'Acceptance household';
    const title = 'Wash dishes for the household';

    createHousehold(name).then(({ household, owner }) => {
      createChore(household.id, {
        title,
        assigneeId: owner.id,
        dueDate: localDate(),
      });
      register('Joining roommate');

      cy.intercept('POST', '**/api/households/join').as('joinHousehold');
      cy.visit('/no-household');
      cy.contains('h1', 'No household yet').should('be.visible');
      cy.get('#invite-code').type(household.inviteCode);
      cy.contains('button', /^Join household$/).click();

      cy.wait('@joinHousehold').its('response.statusCode').should('eq', 200);
      cy.location('pathname').should('eq', '/household');
      cy.contains('h1', name).should('be.visible');
      cy.contains('h3', title).should('be.visible');

      cy.reload();
      cy.location('pathname').should('eq', '/household');
      cy.contains('h1', name).should('be.visible');
      cy.contains('h3', title).should('be.visible');
    });
  });
});
