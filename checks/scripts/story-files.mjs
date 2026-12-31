const STORY_FILE_PATTERN = /\.stories\.[cm]?[jt]sx?$/;

export const isStoryFile = (file) => STORY_FILE_PATTERN.test(file);
