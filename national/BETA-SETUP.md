# TS競馬 全国オンライン招待テストのセットアップ

この手順は正式全国ランク戦ではなく、既存の本編とフレンド戦を保護した実機試験専用です。
同一Firebaseプロジェクト `thoroughbred-success` に専用の名前付きFirestoreデータベース `ts-rank-beta` を新設し、専用コードベース `national-beta` のCallable Function `tsRankBeta` のみをデプロイします。既存RTDB・既存Firestore・既存セーブ・本番ランキング・GitHub Pagesの本編は変更しません。

## 試験内容と制約

- 招待コードで最大32アカウント、48時間。7〜18名の人間で出走、6名以下中止、CPUなし。通常戦2分枠。C2のテスト特別競走は5分枠。
- 初期C3/C2テスト馬、端末の殿堂馬から最大3頭の持込（テスト専用・未認証の能力であることを明示）。本番証明は発行しない。全成績は専用DBのみ。
- サーバーでレースと増減を計算し全参加者に同じリプレイを送る。切断後は再接続して結果確認。スケジュールジョブは作らず、参加者からのアクセスで実行・精算する（全員が切断した場合は再接続後）。
- App Checkはこの招待テストでは未設定・強制なし。Firebase Auth、招待コード、参加上限、期限、インスタンス上限、簡易レート制限、専用DBの全直接アクセス拒否を使用。これらは完全な費用上限でも完全な不正防止でもない。正式戦には本編全機能のサーバー認証とApp Checkが必要。
- 通信・本番環境の確認前に本番機能を有効化しない。

## 1. Firebase管理者の準備

1. Firebaseコンソール https://console.firebase.google.com/ で既存の `thoroughbred-success` を選択。
2. Blazeプランへの変更は、実機テストの費用を承認した場合のみ行う。予算アラートを設定（アラートは費用上限ではない）。既存Realtime Databaseのルールは変更しない。
3. FirebaseコンソールのCloud Shellを開く（端末にCLIをインストールしなくても操作できる）。別のプロジェクトでは絶対に実行しない。既存リソースの削除確認が出たら中断。

## 2. Cloud Shell（管理者が実行）

新規の作業ディレクトリで次を実行：
```sh
git clone --branch national-rank-dev --single-branch https://github.com/Xryo1226/thoroughbred-success.git ts-rank-beta
cd ts-rank-beta/national
node --test tests/*.test.cjs
node scripts/build-beta.cjs
npm --prefix beta-build install --omit=dev
```

テストが通ったことを確認してから、専用DBを新設する：
```sh
firebase firestore:databases:create ts-rank-beta --location asia-northeast1 --project thoroughbred-success
```
既にその名前のDBが存在すると出た場合は再作成せず、DB名とプロジェクトを確認してから次へ。名前付きDBを作るCLIは最新版を使用する。デフォルトDBに置き換えない。

```sh
firebase deploy --config firebase.beta.json --only firestore,functions:national-beta --project thoroughbred-success
```

Firestoreルール、インデックス、関数のデプロイ結果が成功していることを確認する。インデックスの構築に時間がかかる場合は完了まで待つ。別コードベース・他のDB・他の関数の削除/変更を求められたら中断する。電話で既存RTDBのルールを貼り替えるだけではFunctionsはデプロイできない。

## 3. 招待テスト開始

デプロイ完了後に限り実行する：
```sh
node scripts/configure-beta.cjs --open
```
Cloud Shellに招待コードが一度だけ表示される。テスト参加者だけに共有し、GitHub・SNS・チャットの公開欄には載せない。スクリプトはGoogle Cloud CLIの認証を内部で使用し、アクセストークンとサーバー署名鍵は出力しない。

テストページ（GitHub Pages）：https://xryo1226.github.io/thoroughbred-success/national/beta.html

招待コードとトレーナー名で登録し、「全国対戦を開く」。最低7つの異なる認証アカウントが必要。複数台で1頭ずつ登録し、締切まで待つ。同じブラウザの別タブは同じアカウントである可能性がある。

## 4. 停止と状態確認

```sh
node scripts/configure-beta.cjs --status
node scripts/configure-beta.cjs --close
```
停止後は新規参加・出走・ランキング等へのアクセスを拒否する。期限切れでも同様。データや既存サービスの削除は行わない。期限切れ・停止後もデータ保存と関数への拒否リクエスト等で費用が発生し得るため、必要なら管理者が専用リソースの停止・削除を別途判断する。

## 開発者ローカル

```sh
node --test tests/*.test.cjs
node tests/dev-server.cjs
```
http://127.0.0.1:8765/national/beta.html?betaPreview=1&rankDevUid=u0
ローカル専用招待コードは `local-beta-test-1234`。アカウント u0〜u29。メモリDB、Firebase未接続。自動テスト22件、HTTP経由で18アカウントの同一リプレイを確認。実Firebase・クラウドデプロイ・実端末ブラウザは未検証。
