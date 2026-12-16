<?php

declare(strict_types=1);

$lessonId = 'adding-decimal-numbers';
$pageTitle = 'Adding and subtracting decimals';
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">

    <meta
        name="viewport"
        content="width=device-width, initial-scale=1"
    >

    <title>
        <?= htmlspecialchars($pageTitle, ENT_QUOTES, 'UTF-8') ?>
        | Maths1to9
    </title>

    <link
        rel="preload"
        href="../../assets/fonts/Nunito-Variable.woff2"
        as="font"
        type="font/woff2"
        crossorigin
    >
    <link rel="stylesheet" href="../../assets/css/app.css?v=64">
    <link rel="stylesheet" href="../../assets/css/digit-cards.css?v=2">
    <link rel="stylesheet" href="./lesson.css?v=45">
</head>

<body
    data-lesson-id="<?= htmlspecialchars($lessonId, ENT_QUOTES, 'UTF-8') ?>"
    data-lesson-src="./lesson.json"
>
    <header class="site-header">
        <div class="site-header__inner">
            <a class="site-logo" href="../../" aria-label="Maths1to9 home">
                <span class="site-logo__mark" aria-hidden="true">1–9</span>
            </a>
        </div>
    </header>

    <main
        id="lesson-app"
        class="lesson-page"
        aria-live="polite"
    >
        <div
            id="lesson-loading"
            class="lesson-loading"
        >
            Loading lesson…
        </div>
    </main>

    <noscript>
        <div class="noscript-message">
            JavaScript is required to use this lesson.
        </div>
    </noscript>

    <link rel="stylesheet" href="../../vendor/katex/katex.min.css">
    <script src="../../vendor/katex/katex.min.js"></script>
    <script src="./math-text.js?v=2"></script>

    <!-- Shared browser progress handling -->
    <script src="../../assets/js/progress.js?v=3"></script>

    <script src="../../assets/js/digit-cards.js?v=2"></script>

    <script src="./decimal-addition.js?v=12"></script>

    <!-- Data and behaviour specific to this lesson -->
    <script src="./questions.js?v=25"></script>
    <script src="./interactive.js?v=56"></script>

    <script src="./build-it.js?v=7"></script>

    <!-- Shared lesson renderer; loaded last -->
    <script src="../../assets/js/lesson-engine.js?v=83"></script>
</body>
</html>
