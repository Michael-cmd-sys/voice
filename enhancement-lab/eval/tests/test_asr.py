from enhancelab import asr


def test_wer_identical_is_zero():
    assert asr.wer("the quick brown fox", "the quick brown fox") == 0.0


def test_wer_normalizes_case_and_punctuation():
    assert asr.wer("The quick, brown fox!", "the quick brown fox") == 0.0


def test_wer_counts_substitutions():
    # 1 substitution out of 4 words
    assert abs(asr.wer("the quick brown fox", "the quick brown dog") - 0.25) < 1e-9


def test_wer_empty_hypothesis_is_one():
    assert asr.wer("hello world", "") == 1.0
