TEST_CASE("one_letters_score") {
    const std::map<int, std::vector<char>> old{{1, {'A'}}, {4, {'F'}}};
    const auto actual = etl::transform(old);
    REQUIRE(actual.at('f') == 4);
}
