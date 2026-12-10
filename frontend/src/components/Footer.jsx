export default function Footer(){
    return (
        <footer style={styles.footer}>
            © {new Date().getFullYear()} VoxMeet · Designed By VoxMeet Team &amp; Developed by{' '}
            {/* <a
                href="https://www.linkedin.com/in/anuragkumar002"
                target="_blank"
                rel="noopener noreferrer"
                style={styles.link}
            > */}
                Anurag Kumar 
            {/* </a> */}
        </footer>
    );
}

const styles = {
    footer: {
       textAlign: 'center',
       padding: '12px',
       fontSize: 11,
       color:'#5B6259',
       borderTop: '1px solid #E4DCC8',
       fontFamily: "'Inter', sans-serif",
},
// link: { color : '#1B6B63',fontWeight:600, TextDecoration:'none'},
};