export const GlassLinesHelp = `
## Mirrors & windows

The lidar sees through windows and glass doors and into mirrors, so the map can show rooms that do not exist.
Draw a line across every mirror, window or glass door, and everything the robot only saw through it is removed from the map.

After each change a preview runs: starting at the dock, the map fills with everything the robot can reach without crossing a line.
What stays dry lies behind the lines, turns red and disappears. A line that cuts nothing off does not close the opening completely;
make it longer so that it reaches the walls on both sides.

This only changes the map that Valetudo shows. The robot keeps its own map and still believes that the area exists.

The lines are stored once, not per floor. If the robot has several maps, the lines of one map can cut away parts of another.
`;
