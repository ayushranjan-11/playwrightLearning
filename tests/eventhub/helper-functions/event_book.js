class EventAction {
  constructor(page) {
    this.page = page;
  }
}

async function eventNavigation(
  eventTextButtonSelector,
  eventSearchBar,
  bookNowButton,
) {
  // Moving to event section and search for particular event and click on the book button
  await eventTextButtonSelector.click();

  await eventSearchBar.fill("Diwali");

  await bookNowButton.click();
}
