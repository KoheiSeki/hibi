-- embedding を 8 次元から 256 次元にする。
--
-- embedding は本文から作り直せる派生データで、8 次元のベクトルは 256 次元に変換できない。
-- 先に行を消してから、列の型と check 制約を変える。作り直しは、完了した Capture の処理が行う。
-- embedding が無い Capture は、意味検索の対象にならないが、キーワード検索では見つかる。
delete from app.capture_embeddings;

alter table app.capture_embeddings
    drop constraint ck_capture_embeddings__embedding_dimensions,
    drop constraint ck_capture_embeddings__embedding_version;

alter table app.capture_embeddings
    alter column embedding type extensions.vector(256);

alter table app.capture_embeddings
    add constraint ck_capture_embeddings__embedding_dimensions
        check (embedding_dimensions = 256),
    add constraint ck_capture_embeddings__embedding_version
        check (embedding_version = 'capture-embed-v2');
