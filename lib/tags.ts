// Discovery taxonomy only. Article tags are free-form and are NOT limited to this list.
// Modelled on how Substack, Medium and Tumblr organise writing: what a piece IS
// (its form) and what it is ABOUT (its subject).
export const FORMS = [
  'Essay', 'Fiction', 'Poetry', 'Zine', 'Memoir', 'Interview', 'Review',
  'Criticism', 'Photo Essay', 'Comics', 'Podcast', 'Video', 'Music',
];

// Edition's niches. These are the tiles on Discovery and the suggested tags
// when writing. No commas in names: search uses commas to separate tags.
export const SUBJECTS = [
  'Fashion & Styling', 'Writing & Literature', 'Psychology', 'Neuroscience',
  'Mindset & Growth', 'Personal Finance', 'Marketing', 'Branding',
  'Entertainment Industry', 'Reviews & Debriefs',
];

export const ALL_TAGS = [...FORMS, ...SUBJECTS];
