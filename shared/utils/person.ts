// A user as the client gets them: first and last name apart, as VK gives them
export interface PersonNameSource {
  firstName: string
  lastName: string
}

// First and last names with a space between, when there is a last name. Names come in the
// nominative case only, so texts put them after a colon or a dash, not into a sentence that
// would need another case.
export function personName(person: PersonNameSource) {
  return [person.firstName, person.lastName].filter(Boolean).join(' ')
}

// The text under an avatar when there is no photo: the first letter of the name
export function personInitial(person: { firstName: string }) {
  return person.firstName.trim().charAt(0).toUpperCase()
}
