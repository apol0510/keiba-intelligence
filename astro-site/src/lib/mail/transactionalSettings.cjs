/**
 * 本人の手続きに必要なメール（ログインリンク・登録の確認・お問い合わせの控え・申込と入金の確認・購入品の案内）の送信設定。
 *
 * 配信停止（SendGrid の Global Unsubscribe）はお知らせメールを止めるためのもの。この設定が無いと
 * ログインリンクまで破棄され、有料会員がログインも退会もできなくなる（2027-01-02 に 1 名で発生）。
 *
 * 🔴 外すのは配信停止だけ。迷惑メール報告・不達（bounce）の抑止はそのまま効かせる（bypass_list_management は使わない）。
 * 🔴 お知らせ・一斉配信（send-broadcast 等）では使わない。
 */
const TRANSACTIONAL_MAIL_SETTINGS = Object.freeze({
  bypass_unsubscribe_management: Object.freeze({ enable: true }),
});

module.exports = { TRANSACTIONAL_MAIL_SETTINGS };
