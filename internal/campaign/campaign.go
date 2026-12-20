// Package campaign mirrors the puzzle plan of the 40-level campaign in
// web/js/campaign.js, so that the server can generate the campaign puzzles
// ahead of time. A test keeps the two in step.
package campaign

import "github.com/rom/supersudoku/internal/sudoku"

// Level is one campaign level's puzzle: its variant, its grade offset from
// the chosen difficulty and its fixed seed.
type Level struct {
	N       int
	Variant string
	Offset  int
}

// Levels in order (index 0 = level 1).
var Levels = []Level{
	{1, "mini4", -2}, {2, "mini6", -1}, {3, "classic", -1}, {4, "classic", 0}, {5, "diagonal", -1},
	{6, "classic", 0}, {7, "jigsaw6", 0}, {8, "windoku", -1}, {9, "evenodd", 0}, {10, "classic", 0},
	{11, "classic", 0}, {12, "centerdot", 0}, {13, "mini6", 1}, {14, "antiknight", -1}, {15, "jigsaw", 0},
	{16, "classic", 0}, {17, "killer6", 0}, {18, "diagonal", 0}, {19, "big12", -2}, {20, "windoku", 0},
	{21, "classic", 0}, {22, "killer", -1}, {23, "evenodd", 1}, {24, "antiking", 0}, {25, "jigsaw", 0},
	{26, "classic", 1}, {27, "centerdot", 1}, {28, "mega16", -3}, {29, "diagonal", 1}, {30, "jigsaw", 0},
	{31, "classic", 1}, {32, "killer", 0}, {33, "windoku", 1}, {34, "antiknight", 1}, {35, "big12", -1},
	{36, "classic", 1}, {37, "jigsaw", 1}, {38, "killer", 1}, {39, "diagonal", 1}, {40, "classic", 1},
}

// Seed is the fixed puzzle seed of a level (same formula as the client).
func Seed(n int) int64 { return int64(7919*n + 104729) }

// Grade is the difficulty a level's puzzle is generated at when the player
// chose difficulty d.
func Grade(l Level, d string) string {
	i := sudoku.DifficultyIndex(d)
	if i < 0 {
		i = 2
	}
	i = min(5, max(0, i+l.Offset))
	return sudoku.Difficulties[i]
}
