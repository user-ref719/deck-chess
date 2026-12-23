/*
  Lets a web page use Fairy-Stockfish. Part of Deck Chess.

  This program is free software: you can redistribute it and/or modify it under the terms of the
  GNU General Public License as published by the Free Software Foundation, either version 3 of the
  License, or (at your option) any later version.

  This file takes the place of main.cpp: there is no command line that could be read line by line,
  so the page calls the functions below. Results are printed as in the UCI protocol.
*/

#include <deque>
#include <memory>
#include <sstream>
#include <string>

#include <emscripten.h>

#include "bitboard.h"
#include "endgame.h"
#include "piece.h"
#include "position.h"
#include "psqt.h"
#include "search.h"
#include "thread.h"
#include "tt.h"
#include "uci.h"
#include "variant.h"

using namespace Stockfish;

namespace {

const char* const VariantSettings =
#include "deckchess.ini.h"
  ;
const std::string VariantName = "deckchess";

// How long the search may go on without letting the page's messages through.
constexpr TimePoint YieldMs = 40;

Position     pos;
StateListPtr states;

}  // namespace

namespace Stockfish {

// Called again and again during a search. Without it, the page could not stop one.
void let_page_act() {
    static TimePoint last = now();
    if (now() - last < YieldMs)
        return;
    emscripten_sleep(0);
    last = now();
}

}  // namespace Stockfish

extern "C" {

EMSCRIPTEN_KEEPALIVE void engine_init(int hashMb) {
    pieceMap.init();
    variants.init();
    std::istringstream settings(VariantSettings);
    variants.parse_istream<false>(settings);
    UCI::init(Options);
    Options["UCI_Variant"].set_default(VariantName);
    Options["UCI_Chess960"] = std::string("true");
    Options["Use NNUE"]     = std::string("false");
    Options["Hash"]         = std::to_string(hashMb);
    PSQT::init(variants.find(VariantName)->second);
    Bitboards::init();
    Position::init();
    Bitbases::init();
    Endgames::init();
    Threads.set(1);
    Search::clear();
}

// Moves are separated by spaces. Returns how many of them were played before an illegal one.
EMSCRIPTEN_KEEPALIVE int engine_position(const char* fen, const char* moves) {
    states = StateListPtr(new std::deque<StateInfo>(1));
    pos.set(variants.find(VariantName)->second, fen, true, &states->back(), Threads.main());

    std::istringstream list(moves);
    std::string        token;
    int                played = 0;
    for (Move m; list >> token && (m = UCI::to_move(pos, token)) != MOVE_NONE; ++played)
    {
        states->emplace_back();
        pos.do_move(m, states->back());
    }
    return played;
}

EMSCRIPTEN_KEEPALIVE void engine_print_position() {
    sync_cout << "fen " << pos.fen() << sync_endl;
}

EMSCRIPTEN_KEEPALIVE void engine_perft(int depth) {
    Search::LimitsType limits;
    limits.startTime = now();
    limits.perft     = depth;
    Threads.start_thinking(pos, states, limits);
}

// A limit of 0 does not count. Returns when the search is over; engine_stop() ends it early.
EMSCRIPTEN_KEEPALIVE void engine_go(int lines, int depth, int nodes, int movetime) {
    Options["MultiPV"] = std::to_string(lines);
    Search::LimitsType limits;
    limits.startTime = now();
    limits.depth     = depth;
    limits.nodes     = nodes;
    limits.movetime  = movetime;
    Threads.start_thinking(pos, states, limits);
}

EMSCRIPTEN_KEEPALIVE void engine_stop() { Threads.stop = true; }

}  // extern "C"
