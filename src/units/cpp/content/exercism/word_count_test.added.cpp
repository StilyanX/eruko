TEST_CASE("a_word_after_an_apostrophe") {
    REQUIRE(word_count::words("'hi").count("hi") == 1);
}
